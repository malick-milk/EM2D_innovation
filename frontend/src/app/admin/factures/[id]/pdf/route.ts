import { relayerPdf } from "@/lib/pdf";

/** GET /admin/factures/12/pdf : PDF d'une facture ou d'un avoir (équipe). */
export async function GET(_requete: Request, { params }: RouteContext<"/admin/factures/[id]/pdf">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Document introuvable.", { status: 404 });
  return relayerPdf(`/api/admin/factures/${id}/pdf`, "/admin/connexion");
}
