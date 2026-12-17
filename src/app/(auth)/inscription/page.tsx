import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { lireSession } from "@/lib/session";
import { googleActif } from "@/lib/auth";
import { connexionGoogle } from "../actions";
import { BoutonGoogle, FormulaireInscription, Separateur } from "../formulaires";
import { cheminSur } from "@/lib/retour-auth";

export const metadata: Metadata = { title: "Créer mon passeport" };

export default function PageInscription({ searchParams }: PageProps<"/inscription">) {
  return (
    <>
      <p className="etiquette">Passeport Agora Tech</p>
      <h1 className="titre mt-2 text-4xl">
        Créer mon <em>passeport</em>
      </h1>
      <p className="mt-2 mb-7 text-sm text-encre-2">Gratuit. Il te suit à chaque événement de l&apos;IFT.</p>
      <Suspense fallback={<Chargement lignes={4} />}>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Formulaire({ searchParams }: Pick<PageProps<"/inscription">, "searchParams">) {
  const { suite } = await searchParams;
  const retour = cheminSur(typeof suite === "string" ? suite : null);
  if (await lireSession()) redirect(retour ?? "/mon-espace");
  return (
    <>
      {googleActif && (
        <>
          <BoutonGoogle suite={retour ?? undefined} action={connexionGoogle} />
          <Separateur />
        </>
      )}
      <FormulaireInscription suite={retour ?? undefined} />
    </>
  );
}
