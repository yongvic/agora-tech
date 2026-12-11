import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { CarteOpportunite } from "@/components/opportunites";
import { maintenantMs } from "@/lib/evenements";
import { debutDuJour, opportunitesOuvertes } from "@/lib/opportunites";

export const metadata: Metadata = {
  title: "Opportunités",
  description: "Appels à projets, bourses, résidences et concours pour les communautés tech de Lomé.",
};

// P-08 Opportunités.
export default function PageOpportunites() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Appels, bourses, concours</p>
        <h1 className="titre mt-2 mb-8 text-4xl sm:text-5xl">
          Les <em>opportunités</em>
        </h1>
        <Suspense fallback={<Chargement lignes={3} />}>
          <Liste />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Liste() {
  await io(); // les dates limites se comparent à aujourd'hui
  const maintenant = maintenantMs();
  const liste = await opportunitesOuvertes(debutDuJour(maintenant));
  if (liste.length === 0) return <p className="text-encre-2">Aucune opportunité ouverte pour l&apos;instant. Elles sont aussi annoncées dans la lettre d&apos;info.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {liste.map((o) => (
        <CarteOpportunite key={o.slug} o={o} maintenant={maintenant} />
      ))}
    </div>
  );
}
