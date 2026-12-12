import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CalendrierMois, ProchainsEvenements } from "@/components/agenda";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";

export const metadata: Metadata = {
  title: "Agenda",
  description: "Les prochains événements des communautés tech à l'Institut français du Togo.",
};

// P-02 Agenda : vue liste des événements à venir, ou calendrier du mois (?vue=mois).
export default function Agenda(props: PageProps<"/agenda">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-10 sm:py-10">
        <p className="sr-only">Les événements des communautés tech à l&apos;Institut français du Togo, à Lomé. Inscription gratuite.</p>
        <Suspense fallback={<Chargement lignes={4} />}>
          <Vue searchParams={props.searchParams} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Vue({ searchParams }: { searchParams: PageProps<"/agenda">["searchParams"] }) {
  const sp = await searchParams;
  const mois = sp.vue === "mois";
  const onglet = (actif: boolean) => `inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ${actif ? "bg-bloc text-sur-bloc" : "border-[1.5px] border-trait"}`;
  return (
    <>
      {/* Titre et choix de vue sur une seule ligne : la liste commence plus haut sur téléphone. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="titre text-4xl sm:text-5xl">
          L&apos;<em>agenda</em>
        </h1>
        <nav aria-label="Affichage de l'agenda" className="flex gap-1.5">
          <Link href="/agenda" className={onglet(!mois)} aria-current={!mois ? "page" : undefined}>
            Liste
          </Link>
          <Link href="/agenda?vue=mois" className={onglet(mois)} aria-current={mois ? "page" : undefined}>
            Mois
          </Link>
        </nav>
        <a href="/agenda.ics" className="w-full text-sm font-bold text-lien sm:w-auto" title="À ajouter comme agenda par URL dans Google Agenda, Outlook ou ton téléphone">
          S&apos;abonner à l&apos;agenda (iCal)
        </a>
      </div>
      {mois ? (
        <CalendrierMois mois={typeof sp.mois === "string" ? sp.mois : undefined} />
      ) : (
        <ProchainsEvenements
          limite={100}
          filtres
          theme={typeof sp.theme === "string" ? sp.theme : undefined}
          vide="Les communautés réservent les salles de l'IFT quelques semaines à l'avance : reviens bientôt, ou abonne-toi à la lettre d'info depuis ton passeport."
        />
      )}
    </>
  );
}
