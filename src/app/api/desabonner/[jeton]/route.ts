import { lireJeton } from "@/lib/canaux/jetons";
import { db } from "@/lib/db";

// Désabonnement en un clic (RFC 8058) : la messagerie appelle cette adresse en POST, sans ouvrir de page.
// Un GET (antivirus, aperçu de lien) ne change rien : il renvoie vers la page de confirmation.
export async function POST(_request: Request, { params }: RouteContext<"/api/desabonner/[jeton]">) {
  const id = lireJeton("desabonner", (await params).jeton);
  if (!id) return new Response("Lien invalide.", { status: 400 });
  await db.user.updateMany({ where: { id }, data: { lettreInfo: false } });
  return new Response("Désabonnement enregistré.", { status: 200 });
}

export async function GET(request: Request, { params }: RouteContext<"/api/desabonner/[jeton]">) {
  return Response.redirect(new URL(`/desabonner/${(await params).jeton}`, request.url), 303);
}
