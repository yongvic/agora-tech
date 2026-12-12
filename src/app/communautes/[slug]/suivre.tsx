import Link from "next/link";
import { db } from "@/lib/db";
import { lireSession } from "@/lib/session";
import { basculerSuivi } from "./actions";
import { BoutonEnvoi } from "./bouton-envoi";

// Bouton « Suivre cette communauté » : dépend de la personne connectée, lu à chaque requête.
export async function SuivreCommunaute({ communauteId, slug, nom }: { communauteId: string; slug: string; nom: string }) {
  const [session, suiveurs] = await Promise.all([lireSession(), db.suiviCommunaute.count({ where: { communauteId } })]);
  const compte = suiveurs > 0 ? `${suiveurs} personne${suiveurs > 1 ? "s" : ""} sui${suiveurs > 1 ? "vent" : "t"} ${nom}` : null;
  if (!session) {
    return (
      <div className="grid gap-1.5">
        <Link href={`/connexion?suite=/communautes/${slug}`} className="inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-5 font-bold text-white">
          Suivre cette communauté
        </Link>
        {compte && <p className="text-xs text-encre-2">{compte}</p>}
      </div>
    );
  }
  const suit = Boolean(await db.suiviCommunaute.findUnique({ where: { userId_communauteId: { userId: session.user.id, communauteId } }, select: { userId: true } }));
  return (
    <form action={basculerSuivi} className="grid gap-1.5">
      <input type="hidden" name="communauteId" value={communauteId} />
      <BoutonEnvoi suit={suit} />
      <p className="text-xs text-encre-2">
        {suit ? "Tu reçois un email à chaque nouvel événement." : "Un email à chaque nouvel événement, rien d'autre."}
        {compte ? ` ${compte}.` : ""}
      </p>
    </form>
  );
}
