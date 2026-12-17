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

export default function PageConnexion({ searchParams }: PageProps<"/connexion">) {
  return (
    <>
      <p className="etiquette">Bon retour</p>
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
