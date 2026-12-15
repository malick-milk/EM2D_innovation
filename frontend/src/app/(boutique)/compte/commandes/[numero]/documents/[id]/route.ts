import { relayerPdf } from "@/lib/pdf";

/** GET /compte/commandes/CMD-2026-000001/documents/12 : facture du client connecté. */
export async function GET(_requete: Request, { params }: RouteContext<"/compte/commandes/[numero]/documents/[id]">) {
  const { numero, id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Document introuvable.", { status: 404 });
  return relayerPdf(`/api/compte/commandes/${encodeURIComponent(numero)}/documents/${id}/pdf`, "/connexion");
}
