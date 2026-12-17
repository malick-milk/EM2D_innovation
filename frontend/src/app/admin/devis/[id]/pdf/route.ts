import { relayerPdf } from "@/lib/pdf";

/** GET /admin/devis/12/pdf : PDF d'un devis (gestionnaire, comptable). */
export async function GET(_requete: Request, { params }: RouteContext<"/admin/devis/[id]/pdf">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Document introuvable.", { status: 404 });
  return relayerPdf(`/api/admin/devis/${id}/pdf`, "/admin/connexion");
}
