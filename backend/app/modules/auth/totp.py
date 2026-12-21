"""Codes à usage unique basés sur l'heure (TOTP, RFC 6238), sans bibliothèque (D-034).

Le principe, en quatre lignes :
1. le serveur et le téléphone partagent un SECRET (20 octets aléatoires), échangé
   une seule fois grâce au QR code ;
2. on découpe le temps en PAS de 30 secondes : pas = heure_unix // 30 ;
3. code = HMAC-SHA1(secret, pas), réduit à 6 chiffres (« troncature dynamique ») ;
4. le téléphone fait le même calcul hors ligne : les deux trouvent le même code.

Un code volé ne sert que 30 secondes, et une seule fois (voir `verifier`).
Le secret ne quitte jamais le serveur après l'activation : il est chiffré en base.
"""

import base64
import hashlib
import hmac
import io
import secrets
import struct
import time
from functools import cache
from urllib.parse import quote, urlencode

import segno
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from app.core.config import get_settings

PERIODE = 30  # secondes par pas
CHIFFRES = 6
DERIVE_TOLEREE = 1  # pas acceptés avant/après : l'horloge du téléphone peut avoir 30 s d'écart
EMETTEUR = "EM2D Innovation"


# --- Le calcul (RFC 4226 pour HOTP, RFC 6238 pour la version « horaire ») ------------


def generer_secret() -> str:
    """20 octets aléatoires (160 bits, taille recommandée par la RFC), en base 32.

    Base 32 (A-Z, 2-7) : c'est le format que les applications d'authentification
    attendent, et qu'un humain peut recopier sans confondre 0 et O.
    """
    return base64.b32encode(secrets.token_bytes(20)).decode()


def code_au_pas(secret: str, pas: int) -> str:
    cle = base64.b32decode(secret)
    # Le pas, en entier de 8 octets « gros-boutiste » (octet de poids fort en premier)
    empreinte = hmac.new(cle, struct.pack(">Q", pas), hashlib.sha1).digest()
    # Troncature dynamique : les 4 bits de poids faible du dernier octet disent où
    # lire 4 octets dans l'empreinte ; on garde 31 bits (pas de signe), puis 6 chiffres.
    decalage = empreinte[-1] & 0x0F
    nombre = struct.unpack(">I", empreinte[decalage : decalage + 4])[0] & 0x7FFFFFFF
    return str(nombre % 10**CHIFFRES).zfill(CHIFFRES)


def pas_courant(maintenant: float | None = None) -> int:
    return int((time.time() if maintenant is None else maintenant) // PERIODE)


def verifier(
    secret: str, code: str, dernier_pas: int | None = None, maintenant: float | None = None
) -> int | None:
    """Le pas du code s'il est valable, sinon None.

    `dernier_pas` : le pas du dernier code accepté pour ce compte. Un code n'est
    accepté que pour un pas PLUS RÉCENT : quelqu'un qui verrait le code par-dessus
    l'épaule ne pourrait pas le réutiliser dans les mêmes 30 secondes.
    """
    code = code.strip().replace(" ", "")
    if len(code) != CHIFFRES or not code.isdigit():
        return None
    centre = pas_courant(maintenant)
    for pas in range(centre - DERIVE_TOLEREE, centre + DERIVE_TOLEREE + 1):
        if dernier_pas is not None and pas <= dernier_pas:
            continue
        # compare_digest : même durée que les codes diffèrent au 1er ou au 6e chiffre
        if hmac.compare_digest(code_au_pas(secret, pas), code):
            return pas
    return None


# --- L'enrôlement : ce que le téléphone doit recevoir --------------------------------


def uri(secret: str, email: str) -> str:
    """Le lien otpauth:// lu par Google Authenticator, Aegis, 2FAS, Authy..."""
    libelle = quote(f"{EMETTEUR}:{email}")
    parametres = urlencode({"secret": secret, "issuer": EMETTEUR, "digits": CHIFFRES})
    return f"otpauth://totp/{libelle}?{parametres}"


def qr_svg(contenu: str) -> str:
    """Le QR code en document SVG autonome, que le back-office affiche comme image data:.

    svg_inline() conviendrait pour du SVG collé dans le HTML, mais il omet l'espace de noms
    xmlns : servi seul (image data:), le navigateur ne le reconnaîtrait pas comme SVG.
    """
    with io.BytesIO() as tampon:  # fermé en sortie du bloc, même si segno échoue
        segno.make(contenu, error="m").save(
            tampon,
            kind="svg",
            scale=5,
            dark="#2B1E17",
            light="#FFFFFF",
            xmldecl=False,
            svgclass=None,
            lineclass=None,
        )
        return tampon.getvalue().decode()


def secret_lisible(secret: str) -> str:
    """« JBSW Y3DP EHPK 3PXP » : par groupes de 4, pour la saisie à la main."""
    return " ".join(secret[i : i + 4] for i in range(0, len(secret), 4))


# --- Le secret au repos : chiffré en base -----------------------------------------------


@cache
def _fernet() -> Fernet:
    """Clé de chiffrement DÉRIVÉE de la clé JWT par HKDF, avec une étiquette propre.

    Une seule clé à gérer en production ; deux usages qui ne se mélangent pas : la
    clé obtenue ne signe pas de jetons, la clé JWT ne déchiffre rien directement.
    """
    cle = HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"em2d:totp:v1").derive(
        get_settings().jwt_cle.encode()
    )
    return Fernet(base64.urlsafe_b64encode(cle))


def chiffrer(secret: str) -> str:
    return _fernet().encrypt(secret.encode()).decode()


def dechiffrer(chiffre: str) -> str:
    try:
        return _fernet().decrypt(chiffre.encode()).decode()
    except InvalidToken as erreur:  # clé JWT changée : le secret est illisible
        raise ValueError("Secret de double authentification illisible") from erreur
