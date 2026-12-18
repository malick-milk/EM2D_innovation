"use client";

import { useEffect, useRef, useState } from "react";

export type PointQuotidien = { jour: string; visites: number; pages_vues: number };

const ENTIER = new Intl.NumberFormat("fr-FR");
const JOUR_COURT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const JOUR_LONG = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const date = (iso: string) => new Date(`${iso}T12:00:00Z`);

/** Graduations « rondes » (1, 2 ou 5 × 10^n) pour un nombre entier de visites. */
function graduations(max: number): number[] {
  if (max <= 0) return [0, 1];
  const brut = max / 4;
  const puissance = 10 ** Math.floor(Math.log10(brut));
  const pas = Math.max(1, [1, 2, 5, 10].map((m) => m * puissance).find((p) => p >= brut) ?? brut);
  return Array.from({ length: Math.ceil(max / pas) + 1 }, (_, i) => i * pas);
}

/**
 * Visites par jour : une courbe (une seule série, une seule couleur), en SVG sans
 * bibliothèque. Survol ou clavier (flèches ← →) : une ligne verticale et une infobulle
 * avec les visites et les pages vues du jour. Le tableau sous le graphique donne
 * toutes les valeurs (lecteurs d'écran, copie dans un tableur).
 */
export function GraphiqueQuotidien({ points, aujourdhui }: { points: PointQuotidien[]; aujourdhui?: string }) {
  const [actif, setActif] = useState<number | null>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const [L, setL] = useState(720);
  useEffect(() => {
    const element = cadre.current;
    if (!element) return;
    const observateur = new ResizeObserver(([entree]) => setL(Math.max(280, Math.round(entree.contentRect.width))));
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);

  if (points.length === 0) return null;
  const ticks = graduations(Math.max(...points.map((p) => p.visites)));
  const haut = ticks[ticks.length - 1];
  const H = 240, G = 40, D = 8, HAUT = 12, BAS = 28; // prettier-ignore
  const pas = points.length > 1 ? (L - G - D) / (points.length - 1) : 0;
  const x = (i: number) => (points.length > 1 ? G + i * pas : (G + L - D) / 2);
  const y = (v: number) => HAUT + ((haut - v) / haut) * (H - HAUT - BAS);
  const trace = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.visites).toFixed(1)}`).join(" ");
  const aire = `${trace} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  // Aujourd'hui n'est pas fini : sa valeur est forcément basse. Le dernier segment est
  // tracé en pointillés pour qu'on n'y lise pas une chute de fréquentation.
  const dernier = points.length - 1;
  const enCours = dernier > 0 && points[dernier].jour === aujourdhui;
  const traceFerme = enCours ? trace.slice(0, trace.lastIndexOf(" L")) : trace;
  const finEnCours = enCours ? `M${x(dernier - 1)},${y(points[dernier - 1].visites)} L${x(dernier)},${y(points[dernier].visites)}` : "";
  const libelleJour = (i: number) => JOUR_LONG.format(date(points[i].jour)) + (enCours && i === dernier ? " (journée en cours)" : "");
  // Une étiquette de date toutes les ~70 px, pour qu'elles ne se chevauchent jamais
  const tous = Math.max(1, Math.ceil(70 / Math.max(pas, 1)));
  const largeurZone = points.length > 1 ? pas : L - G - D;

  const clavier = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const suivant = (actif ?? -1) + (e.key === "ArrowRight" ? 1 : -1);
    setActif(Math.min(points.length - 1, Math.max(0, suivant)));
  };

  return (
    <figure className="relative">
      <div ref={cadre}>
        <svg
          viewBox={`0 0 ${L} ${H}`}
          className="h-auto w-full touch-pan-y outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          role="img"
          tabIndex={0}
          aria-label={`Visites par jour du ${JOUR_LONG.format(date(points[0].jour))} au ${JOUR_LONG.format(date(points[points.length - 1].jour))}. Flèches gauche et droite pour parcourir les jours.`}
          onKeyDown={clavier}
          onBlur={() => setActif(null)}
          onPointerLeave={() => setActif(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={G} x2={L - D} y1={y(t)} y2={y(t)} stroke="#e6dccd" strokeWidth={1} />
              <text x={G - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-muted text-xs tabular-nums">
                {ENTIER.format(t)}
              </text>
            </g>
          ))}
          <path d={aire} className="fill-serie-1/10" />
          <path d={traceFerme} fill="none" stroke="var(--color-serie-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {enCours && <path d={finEnCours} fill="none" stroke="var(--color-serie-1)" strokeWidth={2} strokeDasharray="4 4" />}
          {points.map((p, i) =>
            i % tous === 0 ? (
              <text key={p.jour} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : "middle"} className="fill-ink-muted text-xs">
                {JOUR_COURT.format(date(p.jour)).replace(".", "")}
              </text>
            ) : null,
          )}
          {actif !== null && (
            <g aria-hidden>
              <line x1={x(actif)} x2={x(actif)} y1={HAUT} y2={y(0)} stroke="#9a8472" strokeWidth={1} strokeDasharray="3 3" />
              {/* point de 10 px entouré du fond : il se détache de la courbe */}
              <circle cx={x(actif)} cy={y(points[actif].visites)} r={5} fill="var(--color-serie-1)" stroke="white" strokeWidth={2} />
            </g>
          )}
          {/* Zones de survol : une bande par jour, sur toute la hauteur, bien plus large que la ligne */}
          {points.map((p, i) => (
            <rect
              key={p.jour}
              x={x(i) - largeurZone / 2}
              y={0}
              width={largeurZone}
              height={H}
              fill="transparent"
              onPointerEnter={() => setActif(i)}
              onPointerDown={() => setActif(i)}
            />
          ))}
        </svg>
      </div>
      {actif !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 w-max rounded-lg border border-border bg-white px-3 py-2 text-sm shadow-md"
          style={{
            left: `${(x(actif) / L) * 100}%`,
            transform: actif > points.length / 2 ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
          }}
        >
          <p className="mb-1 font-semibold first-letter:uppercase">{libelleJour(actif)}</p>
          <p className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-3 bg-serie-1" />
            <strong className="tabular-nums">{ENTIER.format(points[actif].visites)}</strong> visites
          </p>
          <p className="text-ink-muted">{ENTIER.format(points[actif].pages_vues)} pages vues</p>
        </div>
      )}
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-orange-700">Voir les données en tableau</summary>
        <div className="max-h-80 overflow-auto">
          <table className="mt-2 w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-border text-left">
                <th className="py-2 font-semibold">Jour</th>
                <th className="py-2 text-right font-semibold">Visites</th>
                <th className="py-2 text-right font-semibold">Pages vues</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p, i) => (
                <tr key={p.jour} className="border-b border-border/60">
                  <td className="py-1.5 first-letter:uppercase">{libelleJour(i)}</td>
                  <td className="py-1.5 text-right tabular-nums">{ENTIER.format(p.visites)}</td>
                  <td className="py-1.5 text-right tabular-nums">{ENTIER.format(p.pages_vues)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
