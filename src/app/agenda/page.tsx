import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CalendrierMois, ProchainsEvenements } from "@/components/agenda";
import { Chargement } from "@/components/chargement";
import { EvenementsPasses } from "@/components/archives";
import { EntetePublic, PiedDePage } from "@/components/entete-public";

export const metadata: Metadata = {
  title: "Agenda",
  description: "Les prochains événements des communautés tech à l'Institut français du Togo.",
};

// P-02 Agenda : vue liste (frise par jour) des événements à venir, calendrier du mois (?vue=mois),
// ou événements passés avec leurs notes et leurs avis (?vue=passes, 19/12).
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

function IconeVue({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
      <path d={d} />
    </svg>
  );
}

async function Vue({ searchParams }: { searchParams: PageProps<"/agenda">["searchParams"] }) {
  const sp = await searchParams;
  const mois = sp.vue === "mois";
  const passes = sp.vue === "passes";
  const onglet = (actif: boolean) =>
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold motion-safe:transition-colors sm:flex-none " +
    (actif ? "bg-white text-bloc shadow-carte" : "text-white hover:bg-white/10");
  return (
    <>
      {/* En-tête : titre, accroche, choix de vue et abonnement iCal, sur le bleu nuit IFT. */}
      <header className="relative mb-5 overflow-hidden rounded-[28px] bg-bloc px-5 py-5 text-white sm:mb-8 sm:px-9 sm:py-9">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full border-[28px] border-ift opacity-60 max-sm:hidden" />
        <span aria-hidden className="pointer-events-none absolute right-24 bottom-[-3.5rem] size-28 rounded-full bg-soleil opacity-90 max-sm:hidden" />
        <div className="relative flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <p className="flex items-center gap-3 text-[13px] font-bold tracking-[0.1em] text-soleil uppercase max-sm:hidden">
              <span aria-hidden className="h-0.5 w-8 bg-current" />
              Institut français du Togo
            </p>
            <h1 className="titre text-4xl sm:mt-3 sm:text-6xl">
              L&apos;<em>agenda</em>
            </h1>
            {/* Téléphone : une ligne, pour que le premier rendez-vous soit visible sans défiler. */}
            <p className="mt-2 text-white sm:hidden">{passes ? "Comptes rendus, photos et notes des événements passés." : "Inscription gratuite, QR d'entrée dans ton passeport."}</p>
            <p className="mt-3 text-white/85 max-sm:hidden">
              {passes
                ? "Tout ce qui s'est passé à l'IFT : comptes rendus, photos, replays, et les notes laissées par les personnes présentes."
                : "Ateliers, meetups, conférences et hackathons des communautés tech de Lomé. Inscription gratuite, QR d'entrée dans ton passeport."}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:items-end">
            <nav aria-label="Affichage de l'agenda" className="flex w-full gap-1 rounded-full bg-white/10 p-1 sm:w-auto">
              <Link href="/agenda" className={onglet(!mois && !passes)} aria-current={!mois && !passes ? "page" : undefined}>
                <IconeVue d="M8 6h13M8 12h13M8 18h13M3.5 6h.5M3.5 12h.5M3.5 18h.5" />
                Liste
              </Link>
              <Link href="/agenda?vue=mois" className={onglet(mois)} aria-current={mois ? "page" : undefined}>
                <IconeVue d="M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18" />
                Mois
              </Link>
              <Link href="/agenda?vue=passes" className={onglet(passes)} aria-current={passes ? "page" : undefined}>
                <IconeVue d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4M12 8v4l3 2" />
                Passés
              </Link>
            </nav>
            <a
              href="/agenda.ics"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-white underline-offset-4 hover:underline max-sm:hidden"
              title="À ajouter comme agenda par URL dans Google Agenda, Outlook ou ton téléphone"
            >
              <IconeVue d="M12 4v11m-5-5 5 5 5-5M5 20h14" />
              S&apos;abonner à l&apos;agenda (iCal)
            </a>
          </div>
        </div>
      </header>
      {passes ? (
        <EvenementsPasses sp={sp} />
      ) : mois ? (
        <CalendrierMois mois={typeof sp.mois === "string" ? sp.mois : undefined} />
      ) : (
        <ProchainsEvenements
          limite={100}
          filtres
          theme={typeof sp.theme === "string" ? sp.theme : undefined}
          vide="Les communautés réservent les salles de l'IFT quelques semaines à l'avance : reviens bientôt, ou abonne-toi à la lettre d'info depuis ton passeport."
        />
      )}
      {/* Téléphone : l'abonnement iCal (geste d'habitué) passe sous la liste au lieu de repousser le premier rendez-vous. */}
      <a href="/agenda.ics" className="mt-8 inline-flex min-h-12 items-center gap-2 text-base font-bold text-lien underline underline-offset-4 sm:hidden">
        <IconeVue d="M12 4v11m-5-5 5 5 5-5M5 20h14" />
        S&apos;abonner à l&apos;agenda (iCal)
      </a>
    </>
  );
}
