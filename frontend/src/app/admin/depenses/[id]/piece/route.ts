import { relayerFichier } from "@/lib/pdf";

/** GET /admin/depenses/12/piece : pièce justificative (fichier privé, comptable). */
export async function GET(_requete: Request, { params }: RouteContext<"/admin/depenses/[id]/piece">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Document introuvable.", { status: 404 });
  return relayerFichier(`/api/admin/depenses/${id}/piece`, "/admin/connexion");
}
