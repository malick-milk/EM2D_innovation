"use client";

import { useEffect, useRef, useState } from "react";

export type PointMensuel = {
  mois: string;
  ca_ht: string;
  marge_brute: string;
  charges: string;
};

const SERIES = [
  {
    cle: "ca_ht",
    libelle: "Chiffre d'affaires HT",
    couleur: "var(--color-serie-1)",
  },
  {
    cle: "marge_brute",
    libelle: "Marge brute",
    couleur: "var(--color-serie-2)",
  },
] as const;

const COMPACT = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const ENTIER = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const NOM_MOIS = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  timeZone: "UTC",
});
const MOIS_LONG = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dateMois = (iso: string) => new Date(`${iso}T12:00:00Z`);
const fcfa = (n: number) => `${ENTIER.format(n)} FCFA`;

/** Graduations « rondes » : 0, 100 k, 200 k… (1, 2 ou 5 × 10^n par pas). */
function graduations(max: number): number[] {
  if (max <= 0) return [0];
  const brut = max / 4;
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const pas =
    [1, 2, 5, 10].map((m) => m * puissance).find((p) => p >= brut) ?? brut;
  return Array.from({ length: Math.ceil(max / pas) + 1 }, (_, i) => i * pas);
}

/**
 * Colonnes groupées CA / marge sur 12 mois, en SVG (aucune bibliothèque).
 * Une seule échelle (deux montants en FCFA) ; survol ou focus clavier sur un mois :
 * infobulle avec toutes les valeurs ; le tableau sous le graphique les donne toutes.
 * Une marge négative descend sous la ligne de base.
 */
export function GraphiqueMensuel({ points }: { points: PointMensuel[] }) {
  const [actif, setActif] = useState<number | null>(null);
  // Le viewBox suit la largeur réelle : 1 unité = 1 pixel, le texte garde 12 px
  // sur téléphone comme sur grand écran (au lieu d'être réduit avec le dessin).
  const cadre = useRef<HTMLDivElement>(null);
  const [L, setL] = useState(720);
  useEffect(() => {
    const element = cadre.current;
    if (!element) return;
    const observateur = new ResizeObserver(([entree]) =>
      setL(Math.max(280, Math.round(entree.contentRect.width))),
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);
  const valeurs = points.map((p) => ({
    ca: Number(p.ca_ht),
    marge: Number(p.marge_brute),
    charges: Number(p.charges),
  }));
  const ticks = graduations(
    Math.max(0, ...valeurs.flatMap((v) => [v.ca, v.marge])),
  );
  const min = Math.min(0, ...valeurs.map((v) => v.marge));
  const haut = ticks[ticks.length - 1] || 1;

  const H = 260,
    G = 48,
    D = 4,
    HAUT = 12,
    BAS = 28; // hauteur et marges du viewBox
  const largeurMois = (L - G - D) / points.length;
  const barre = Math.max(3, Math.min(24, (largeurMois - 6) / 2)); // ≤ 24 px, le reste est de l'air
  const etroit = largeurMois < 34; // téléphone : une initiale par mois
  const y = (v: number) =>
    HAUT + ((haut - v) / (haut - min)) * (H - HAUT - BAS);
  const base = y(0);

  /** Colonne au bout arrondi (4 px) et pied carré, posée sur la ligne de base. */
  const colonne = (x: number, v: number) => {
    const h = Math.abs(base - y(v));
    if (h < 0.5) return "";
    const r = Math.min(4, h, barre / 2);
    const s = v >= 0 ? -1 : 1; // vers le haut, ou vers le bas pour une valeur négative
    return `M${x},${base} v${s * (h - r)} q0,${s * r} ${r},${s * r} h${barre - 2 * r} q${r},0 ${r},${-s * r} v${-s * (h - r)} z`;
  };

  return (
    <figure className="relative">
      <ul className="mb-3 flex flex-wrap gap-4 text-sm" aria-label="Légende">
        {SERIES.map((s) => (
          <li key={s.cle} className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-3 rounded-sm"
              style={{ background: s.couleur }}
            />
            {s.libelle}
          </li>
        ))}
      </ul>
      <div ref={cadre}>
        <svg
          viewBox={`0 0 ${L} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label="Chiffre d'affaires et marge brute des 12 derniers mois"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={G}
                x2={L - D}
                y1={y(t)}
                y2={y(t)}
                stroke="#e6dccd"
                strokeWidth={1}
              />
              <text
                x={G - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-muted text-xs tabular-nums"
              >
                {COMPACT.format(t)}
              </text>
            </g>
          ))}
          {min < 0 && (
            <line
              x1={G}
              x2={L - D}
              y1={base}
              y2={base}
              stroke="#9a8472"
              strokeWidth={1}
            />
          )}
          {points.map((p, i) => {
            const x0 = G + i * largeurMois;
            const milieu = x0 + largeurMois / 2;
            const v = valeurs[i];
            return (
              <g key={p.mois}>
                {actif === i && (
                  <rect
                    x={x0}
                    y={HAUT}
                    width={largeurMois}
                    height={H - HAUT - BAS}
                    className="fill-sable-100"
                  />
                )}
                {/* 2 px d'écart (couleur du fond) entre les deux colonnes d'un mois */}
                <path
                  d={colonne(milieu - barre - 1, v.ca)}
                  fill={SERIES[0].couleur}
                />
                <path
                  d={colonne(milieu + 1, v.marge)}
                  fill={SERIES[1].couleur}
                />
                <text
                  x={milieu}
                  y={H - 10}
                  textAnchor="middle"
                  className="fill-ink-muted text-xs"
                >
                  {etroit
                    ? NOM_MOIS.format(dateMois(p.mois)).charAt(0).toUpperCase()
                    : NOM_MOIS.format(dateMois(p.mois)).replace(".", "")}
                </text>
                {/* Zone de survol = toute la largeur du mois, bien plus grande que les barres */}
                <rect
                  x={x0}
                  y={0}
                  width={largeurMois}
                  height={H}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${MOIS_LONG.format(dateMois(p.mois))} : chiffre d'affaires ${fcfa(v.ca)}, marge ${fcfa(v.marge)}`}
                  className="outline-none focus-visible:stroke-orange-700 focus-visible:stroke-2"
                  onPointerEnter={() => setActif(i)}
                  onPointerLeave={() => setActif(null)}
                  onFocus={() => setActif(i)}
                  onBlur={() => setActif(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
      {actif !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-8 z-10 w-max max-w-72 rounded-lg whitespace-nowrap border border-border bg-white px-3 py-2 text-sm shadow-md"
          style={{
            left: `${((G + (actif + 0.5) * largeurMois) / L) * 100}%`,
            transform:
              actif > points.length / 2
                ? "translateX(calc(-100% - 12px))"
                : "translateX(12px)",
          }}
        >
          <p className="mb-1 font-semibold capitalize">
            {MOIS_LONG.format(dateMois(points[actif].mois))}
          </p>
          {SERIES.map((s) => (
            <p key={s.cle} className="flex items-center gap-2">
              <span
                aria-hidden
                className="h-0.5 w-3"
                style={{ background: s.couleur }}
              />
              <strong className="tabular-nums">
                {fcfa(
                  s.cle === "ca_ht" ? valeurs[actif].ca : valeurs[actif].marge,
                )}
              </strong>
              <span className="text-ink-muted">{s.libelle}</span>
            </p>
          ))}
          <p className="mt-1 text-ink-muted">
            Charges : {fcfa(valeurs[actif].charges)}
          </p>
        </div>
      )}
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-orange-700">
          Voir les données en tableau
        </summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="py-2 font-semibold">Mois</th>
                <th className="py-2 text-right font-semibold">CA HT</th>
                <th className="py-2 text-right font-semibold">Marge brute</th>
                <th className="py-2 text-right font-semibold">Charges</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={p.mois} className="border-b border-border/60">
                  <td className="py-1.5 capitalize">
                    {MOIS_LONG.format(dateMois(p.mois))}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {fcfa(valeurs[i].ca)}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {fcfa(valeurs[i].marge)}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {fcfa(valeurs[i].charges)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
