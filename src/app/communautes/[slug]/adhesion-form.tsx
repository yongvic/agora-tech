import Link from "next/link";
import { db } from "@/lib/db";
import { lireSession, profilComplet } from "@/lib/session";
import { adherer } from "./adhesion";
import { questionsAdhesion, REPONSE_MAX } from "@/lib/adhesions";
import { avecSuite } from "@/lib/retour-auth";
import { ZoneTexte } from "@/components/ui";
import { BoutonAttente } from "@/components/bouton-attente";

const bouton = "inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-6 font-bold text-white";

export async function ActionAdhesion({ communauteId, slug, validation, configuration, erreur }: {
  communauteId: string; slug: string; validation: boolean; configuration: unknown; erreur?: string;
}) {
  const retour = `/communautes/${slug}#adhesion`;
  const session = await lireSession();
  if (!session) return <div className="flex flex-wrap gap-3">
    <Link href={avecSuite("/inscription", retour)} className={bouton}>Créer un compte pour adhérer</Link>
    <Link href={avecSuite("/connexion", retour)} className="inline-flex min-h-12 items-center px-2 font-bold text-lien">J’ai déjà un compte</Link>
  </div>;
  if (!profilComplet(session.user)) return <Link href={avecSuite("/completer-profil", retour)} className={bouton}>Compléter mon profil</Link>;
  const adhesion = await db.membreCommunaute.findUnique({ where: { userId_communauteId: { userId: session.user.id, communauteId } }, select: { statut: true } });
  if (adhesion) {
    const message = {
      membre: "Tu es membre de cette communauté.",
      en_attente: "Ta demande est envoyée et attend la décision d’un responsable.",
      refusee: "Ta demande d’adhésion a été refusée.",
    }[adhesion.statut];
    return <p role="status" className="rounded-xl bg-surface px-4 py-3 text-sm font-semibold">{message} <Link href="/mon-espace#mes-communautes" className="text-lien underline">Mes communautés</Link></p>;
  }
  const questions = questionsAdhesion(configuration);
  return (
    <form action={adherer} className="grid w-full max-w-xl justify-items-start gap-3">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />
      {erreur && <p role="alert" className="text-sm font-bold text-danger">{erreur === "questions-modifiees" ? "Les questions ont changé. Vérifie le formulaire avant de renvoyer ta demande." : "Vérifie tes réponses avant de renvoyer le formulaire."}</p>}
      {questions.length > 0 && (
        <fieldset className="grid w-full gap-3">
          <legend className="mb-1 font-bold">Questions facultatives</legend>
          <p className="text-sm text-encre-2">Seuls les responsables autorisés et l’IFT peuvent lire tes réponses. N’y indique pas de données sensibles.</p>
          {questions.map((q, i) => <ZoneTexte key={q} label={q} id={`adhesion-reponse-${i}`} name={`reponse-${i}`} rows={2} maxLength={REPONSE_MAX} />)}
        </fieldset>
      )}
      <p className="text-sm text-encre-2">En adhérant, ton nom et ton adresse email sont visibles par les responsables de la communauté et par l’IFT.</p>
      <BoutonAttente enCours="Envoi…" className={bouton}>{validation ? "Envoyer ma demande d’adhésion" : "Adhérer"}</BoutonAttente>
    </form>
  );
}
