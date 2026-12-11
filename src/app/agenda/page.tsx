import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CalendrierMois, ProchainsEvenements } from "@/components/agenda";
import { Chargement } from "@/components/chargement";
import { EntetePublic } from "@/components/entete-public";

export const metadata: Metadata = {
  title: "Agenda",
  description: "Les prochains événements des communautés tech à l'Institut français du Togo.",
};

// P-02 Agenda : vue liste des événements à venir, ou calendrier du mois (?vue=mois).
export default function Agenda(props: PageProps<"/agenda">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Institut français du Togo · Lomé</p>
        <h1 className="titre mt-2 mb-6 text-4xl sm:text-5xl">
          L&apos;<em>agenda</em>
        </h1>
        <Suspense fallback={<Chargement lignes={4} />}>
          <Vue searchParams={props.searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Vue({ searchParams }: { searchParams: PageProps<"/agenda">["searchParams"] }) {
  const sp = await searchParams;
  const mois = sp.vue === "mois";
  const onglet = (actif: boolean) => `min-h-10 content-center rounded-full px-4 text-sm font-bold ${actif ? "bg-bloc text-sur-bloc" : "border-[1.5px] border-trait"}`;
  return (
    <>
      <nav aria-label="Affichage de l'agenda" className="mb-6 flex gap-2">
        <Link href="/agenda" className={onglet(!mois)} aria-current={!mois ? "page" : undefined}>
          Liste
        </Link>
        <Link href="/agenda?vue=mois" className={onglet(mois)} aria-current={mois ? "page" : undefined}>
          Calendrier
        </Link>
      </nav>
      {mois ? <CalendrierMois mois={typeof sp.mois === "string" ? sp.mois : undefined} /> : <ProchainsEvenements limite={100} vide="Aucun événement à venir pour l'instant." />}
    </>
  );
}
