import { lirePeriode } from "@/lib/format";
import { relayerFichier } from "@/lib/pdf";

/** GET /admin/finances/rapport/xlsx?debut=…&fin=… : rapport de gestion (Excel ou PDF). */
export async function GET(requete: Request, { params }: RouteContext<"/admin/finances/rapport/[format]">) {
  const { format } = await params;
  if (format !== "xlsx" && format !== "pdf") return new Response("Format inconnu.", { status: 404 });
  const url = new URL(requete.url);
  // Seules des dates AAAA-MM-JJ passent : rien d'autre n'est transmis à l'API
  const periode = lirePeriode(url.searchParams.get("debut") ?? undefined, url.searchParams.get("fin") ?? undefined);
  return relayerFichier(`/api/admin/finances/rapport.${format}?${new URLSearchParams(periode)}`, "/admin/connexion");
}
