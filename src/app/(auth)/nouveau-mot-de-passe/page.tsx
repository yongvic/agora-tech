import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { MessageErreur } from "@/components/ui";
import { FormulaireNouveauMotDePasse } from "../formulaires";

export const metadata: Metadata = { title: "Nouveau mot de passe", robots: { index: false } };

// Page ouverte depuis le lien reçu par email. Le lien seul ne change rien : il faut saisir le mot de passe.
export default function PageNouveauMotDePasse({ searchParams }: PageProps<"/nouveau-mot-de-passe">) {
  return (
    <>
      <p className="etiquette">Passeport Agora Tech</p>
      <h1 className="titre mt-2 mb-7 text-4xl">
        Nouveau <em>mot de passe</em>
      </h1>
      <Suspense fallback={<Chargement lignes={2} />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/nouveau-mot-de-passe">, "searchParams">) {
  const { jeton } = await searchParams;
  if (typeof jeton !== "string" || jeton.length < 10) {
    return (
      <MessageErreur>
        Ce lien est incomplet.{" "}
        <Link href="/mot-de-passe-oublie" className="font-bold underline">
          Demande un nouveau lien
        </Link>
      </MessageErreur>
    );
  }
  return <FormulaireNouveauMotDePasse jeton={jeton} />;
}
