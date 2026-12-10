import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { lireSession } from "@/lib/session";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { FormulaireConnexion } from "../formulaires";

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
  const session = await lireSession();
  if (session) {
    const role = session.user.role;
    redirect(estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/");
  }
  const { suite } = await searchParams;
  return <FormulaireConnexion suite={typeof suite === "string" ? suite : undefined} />;
}
