import { revalidateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { evenementPourCheckin, listeCheckin, synchroniser } from "@/lib/checkin";

const nonAutorise = () => Response.json({ erreur: "Accès refusé ou check-in fermé." }, { status: 403 });

// GET : liste des inscrits (empreintes des QR) pour préparer le check-in, y compris hors ligne.
export async function GET(request: Request, { params }: RouteContext<"/api/checkin/[id]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ erreur: "Connexion requise." }, { status: 401 });
  const ev = await evenementPourCheckin((await params).id, session.user.id, session.user.role);
  if (!ev) return nonAutorise();
  const liste = await listeCheckin(ev.id, ev.capacite);
  return Response.json(
    { evenement: { id: ev.id, titre: ev.titre, capacite: ev.capacite }, ...liste, genereLe: Date.now() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

// POST : présences enregistrées sur le téléphone (scans, cochées à la main, passeports express).
export async function POST(request: Request, { params }: RouteContext<"/api/checkin/[id]">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ erreur: "Connexion requise." }, { status: 401 });
  const ev = await evenementPourCheckin((await params).id, session.user.id, session.user.role, "envoi");
  if (!ev) return nonAutorise();
  const resultat = await synchroniser(ev, session.user.id, await request.json().catch(() => null));
  if (!resultat) return Response.json({ erreur: "Données invalides." }, { status: 400 });
  // Nouvelles présences : la page publique (« présents vérifiés ») et les listes doivent se mettre à jour.
  if (resultat.resultats.some((r) => r.etat === "present")) {
    revalidateTag(TAG_EVENEMENTS, { expire: 0 });
    if (ev.slug) revalidateTag(tagEvenement(ev.slug), { expire: 0 });
  }
  return Response.json({ ...resultat, ...(await listeCheckin(ev.id, ev.capacite)) }, { headers: { "Cache-Control": "no-store" } });
}
