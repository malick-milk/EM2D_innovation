"""Recherche tolérante : « wifi » trouve « Wi-Fi », « imprimente » trouve « imprimante » (D-030).

La recherche plein texte (migration 0001) reste la base : elle comprend le français
(« routeurs » trouve « routeur »). Elle a deux angles morts, révélés par le tableau
« Recherches sans résultat » de l'audience (D-029) :
- l'écriture : « Wi-Fi » est découpé en « wi », « fi », « wi-f » ; « wifi » ne
  correspond à aucun de ces mots. Idem « tplink » / « TP-Link ».
- les fautes de frappe : « imprimente », « routeru », « ondulleur ».

On ajoute l'extension pg_trgm (trigrammes : suites de 3 caractères) et deux fonctions :
- normaliser(t) : minuscules, sans accents, tirets retirés : « Câble Wi-Fi » -> « cable wifi »
- compacter(t)  : normalisé, lettres et chiffres seuls      : « Câble Wi-Fi » -> « cablewifi »
Elles sont IMMUTABLE (même entrée, même sortie, toujours) : c'est la condition pour
indexer une expression. unaccent() seule ne l'est pas (son dictionnaire pourrait
changer) : on l'appelle en nommant explicitement le dictionnaire et le schéma.

Deux index de trigrammes :
- sur le texte compacté du nom, de la marque et de la référence : « tplink »,
  « wi fi », « res0001 » s'y cherchent avec LIKE '%…%' ;
- sur le texte normalisé du nom, de la marque et de la description : un mot entier
  (« wifi ») s'y cherche avec une expression régulière, un mot mal tapé avec <%.

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-18
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Le service (catalogue/service.py, TEXTE_COMPACT et TEXTE_MOTS) écrit EXACTEMENT les
# mêmes expressions, sinon PostgreSQL ne reconnaîtrait pas les index.
NOMS = "nom || ' ' || coalesce(marque, '') || ' ' || reference"
MOTS = "nom || ' ' || coalesce(marque, '') || ' ' || coalesce(description, '')"


def upgrade() -> None:
    op.execute(f"""
        CREATE EXTENSION IF NOT EXISTS pg_trgm;

        CREATE FUNCTION normaliser(t text) RETURNS text
            LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
            RETURN replace(lower(public.unaccent('public.unaccent'::regdictionary, t)), '-', '');

        CREATE FUNCTION compacter(t text) RETURNS text
            LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
            RETURN regexp_replace(normaliser(t), '[^a-z0-9]+', '', 'g');

        -- gin_trgm_ops : l'index range chaque trigramme du texte ; il sert LIKE '%…%',
        -- les expressions régulières (~) et la ressemblance de mots (<%).
        CREATE INDEX produits_compact_idx ON produits
            USING gin (compacter({NOMS}) gin_trgm_ops);
        CREATE INDEX produits_mots_idx ON produits
            USING gin (normaliser({MOTS}) gin_trgm_ops);
    """)


def downgrade() -> None:
    op.execute("""
        DROP INDEX produits_mots_idx;
        DROP INDEX produits_compact_idx;
        DROP FUNCTION compacter(text);
        DROP FUNCTION normaliser(text);
        DROP EXTENSION pg_trgm;
    """)
