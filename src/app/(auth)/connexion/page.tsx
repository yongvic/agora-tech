import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { lireSession } from "@/lib/session";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { googleActif } from "@/lib/auth";
import { estDemo } from "@/lib/demo";
import { ComptesDemo } from "@/components/demo";
import { MessageErreur, MessageSucces } from "@/components/ui";
import { connexionGoogle } from "../actions";
import { BoutonGoogle, FormulaireConnexion, Separateur } from "../formulaires";
import { cheminSur } from "@/lib/retour-auth";

export const metadata: Metadata = { title: "Se connecter" };

// Arrivée depuis une page protégée (?suite=) : dire pourquoi la connexion est demandée et où l'on revient (D7).
function raisonConnexion(suite: string) {
  if (suite.startsWith("/communaute/checkin/"))
    return "Connecte-toi pour ouvrir le check-in. Les présences déjà gardées sur ce téléphone restent là.";
  if (/^\/evenements\/[^/]+\/avis/.test(suite)) return "Connecte-toi pour donner ton avis. Tu reviens ensuite sur le formulaire.";
  if (suite.startsWith("/evenements/")) return "Connecte-toi pour réserver ta place. Tu reviens ensuite sur la page de l'événement.";
  if (suite.startsWith("/partenaire/devenir"))
    return "Pour proposer un partenariat, connecte-toi, ou crée un compte gratuit plus bas : la demande de ton entreprise sera liée à ce compte.";
  if (suite.startsWith("/communautes/")) return "Connecte-toi pour rejoindre cette communauté. Tu reviens ensuite sur sa page.";
  return "Cette page demande d'être connecté·e. Tu y reviens juste après.";
}

export default function PageConnexion({ searchParams }: PageProps<"/connexion">) {
  return (
    <>
      <p className="etiquette">Ton compte</p>
      <h1 className="titre mt-2 mb-7 text-4xl">
        Se <em>connecter</em>
      </h1>
      <Suspense fallback={<Chargement lignes={2} />}>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Formulaire({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  const { suite, error, motdepasse } = await searchParams;
  const s = cheminSur(typeof suite === "string" ? suite : null) ?? undefined;
  const session = await lireSession();
  if (session) {
    const role = session.user.role;
    redirect(s ?? (estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/"));
  }
  return (
    <>
      {s && (
        <p role="status" className="mb-5 rounded-xl bg-ift-doux px-3.5 py-3 text-base">
          {raisonConnexion(s)}
        </p>
      )}
      {motdepasse === "change" && (
        <div className="mb-4">
          <MessageSucces>Mot de passe enregistré. Connecte-toi avec ton nouveau mot de passe.</MessageSucces>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <MessageErreur>
            {error === "account_not_linked"
              ? "Un compte existe déjà avec cet email : connecte-toi avec ton mot de passe."
              : "La connexion avec Google n'a pas abouti. Réessaie ou utilise ton mot de passe."}
          </MessageErreur>
        </div>
      )}
      {estDemo && <ComptesDemo />}
      {googleActif && (
        <>
          <BoutonGoogle suite={s} action={connexionGoogle} />
          <Separateur />
        </>
      )}
      <FormulaireConnexion suite={s} />
    </>
  );
}
