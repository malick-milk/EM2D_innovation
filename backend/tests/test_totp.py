"""L'algorithme TOTP, vérifié contre les valeurs officielles de la RFC 6238 (annexe B)."""

import base64

import pytest

from app.modules.auth import totp

# Secret de la RFC : les 20 octets ASCII « 12345678901234567890 »
SECRET_RFC = base64.b32encode(b"12345678901234567890").decode()


@pytest.mark.parametrize(
    ("heure", "attendu"),
    [
        # La RFC donne 8 chiffres ; nos codes en ont 6 : ce sont les 6 derniers
        (59, "287082"),  # 94287082
        (1111111109, "081804"),  # 07081804
        (1111111111, "050471"),  # 14050471
        (1234567890, "005924"),  # 89005924
        (2000000000, "279037"),  # 69279037
    ],
)
def test_valeurs_de_la_rfc_6238(heure, attendu):
    assert totp.code_au_pas(SECRET_RFC, totp.pas_courant(heure)) == attendu


def test_derive_d_un_pas_toleree_pas_deux():
    maintenant = 1_800_000_000
    pas = totp.pas_courant(maintenant)
    assert totp.verifier(SECRET_RFC, totp.code_au_pas(SECRET_RFC, pas - 1), None, maintenant)
    assert totp.verifier(SECRET_RFC, totp.code_au_pas(SECRET_RFC, pas + 1), None, maintenant)
    assert not totp.verifier(SECRET_RFC, totp.code_au_pas(SECRET_RFC, pas - 2), None, maintenant)


def test_un_code_ne_sert_qu_une_fois():
    maintenant = 1_800_000_000
    code = totp.code_au_pas(SECRET_RFC, totp.pas_courant(maintenant))
    pas = totp.verifier(SECRET_RFC, code, None, maintenant)
    assert pas is not None
    assert totp.verifier(SECRET_RFC, code, pas, maintenant) is None  # rejeu refusé


@pytest.mark.parametrize("code", ["", "12345", "1234567", "abcdef", "12 34 5"])
def test_codes_mal_formes(code):
    assert totp.verifier(SECRET_RFC, code) is None


def test_secret_chiffre_et_dechiffre():
    secret = totp.generer_secret()
    assert len(base64.b32decode(secret)) == 20
    chiffre = totp.chiffrer(secret)
    assert secret not in chiffre
    assert totp.dechiffrer(chiffre) == secret


def test_uri_et_qr_code():
    lien = totp.uri("JBSWY3DPEHPK3PXP", "fatou@em2d.sn")
    assert lien.startswith("otpauth://totp/EM2D%20Innovation%3Afatou%40em2d.sn?")
    assert "secret=JBSWY3DPEHPK3PXP" in lien and "issuer=EM2D+Innovation" in lien
    svg = totp.qr_svg(lien)
    # Autonome : l'espace de noms est indispensable pour une image data:
    assert svg.startswith("<svg") and 'xmlns="http://www.w3.org/2000/svg"' in svg
