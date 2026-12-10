import type { Metadata } from "next";
import { Suspense } from "react";
import { ProchainsEvenements } from "@/components/agenda";
import { Chargement } from "@/components/chargement";
import { EntetePublic } from "@/components/entete-public";

export const metadata: Metadata = {
  title: "Agenda",
  description: "Les prochains événements des communautés tech à l'Institut français du Togo.",
};

// P-02 Agenda (vue liste ; la vue calendrier du mois viendra ensuite).
export default function Agenda() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Institut français du Togo · Lomé</p>
        <h1 className="titre mt-2 mb-8 text-4xl sm:text-5xl">
          L&apos;<em>agenda</em>
        </h1>
        <Suspense fallback={<Chargement lignes={4} />}>
          <ProchainsEvenements limite={100} vide="Aucun événement à venir pour l'instant." />
        </Suspense>
      </main>
    </>
  );
}
