import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { lireSession, profilComplet } from "@/lib/session";
import { FormulaireCompleter } from "./formulaire";
import { avecSuite, cheminSur } from "@/lib/retour-auth";

export const metadata: Metadata = { title: "Compléter mon profil" };

export default function PageCompleter({ searchParams }: PageProps<"/completer-profil">) {
  return (
    <>
      <p className="etiquette">Dernière étape</p>
      <h1 className="titre mt-2 text-4xl">
        Compléter mon <em>passeport</em>
      </h1>
      <p className="mt-2 mb-7 text-sm text-encre-2">Google ne nous transmet pas ton numéro. Il nous le faut pour tes rappels et ton QR.</p>
      <Suspense fallback={<Chargement lignes={2} />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/completer-profil">, "searchParams">) {
  const { suite } = await searchParams;
  const retour = cheminSur(typeof suite === "string" ? suite : null);
  const session = await lireSession();
  if (!session) redirect(avecSuite("/connexion", retour));
  if (profilComplet(session.user)) {
    const role = session.user.role;
    redirect(retour ?? (estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/mon-espace"));
  }
  return <FormulaireCompleter nom={session.user.name} email={session.user.email} suite={retour ?? undefined} />;
}
