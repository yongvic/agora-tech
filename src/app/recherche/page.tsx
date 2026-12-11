import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { GrilleCommunautes } from "@/components/communautes";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { CarteEvenement } from "@/components/evenements";
import { CarteOpportunite } from "@/components/opportunites";
import { maintenantMs } from "@/lib/evenements";
import { rechercher } from "@/lib/recherche";

export const metadata: Metadata = { title: "Recherche", robots: { index: false } };

export default function PageRecherche(props: PageProps<"/recherche">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <h1 className="titre text-4xl sm:text-5xl">
          <em>Rechercher</em>
        </h1>
        <Suspense fallback={<Chargement lignes={3} />}>
          <Resultats searchParams={props.searchParams} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Resultats({ searchParams }: { searchParams: PageProps<"/recherche">["searchParams"] }) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").slice(0, 100);
  const r = q ? await rechercher(q) : null;
  await io();
  const maintenant = maintenantMs();
  const total = r ? r.communautes.length + r.evenements.length + r.opportunites.length : 0;
  return (
    <>
      <form action="/recherche" role="search" className="mt-6 flex gap-2">
        <label htmlFor="q" className="sr-only">
          Mots recherchés
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Une communauté, un thème, un événement…"
          className="min-h-12 flex-1 rounded-full border-[1.5px] border-trait bg-surface px-5 text-[15px]"
        />
        <button type="submit" className="min-h-12 rounded-full bg-laterite px-6 font-bold text-white">
          Chercher
        </button>
      </form>
      {r && (
        <p className="etiquette mt-4" role="status">
          {total} résultat{total > 1 ? "s" : ""} pour « {q} »
        </p>
      )}
      {r && r.communautes.length > 0 && (
        <section className="mt-8">
          <h2 className="titre mb-4 text-2xl">Communautés</h2>
          <GrilleCommunautes communautes={r.communautes} />
        </section>
      )}
      {r && r.evenements.length > 0 && (
        <section className="mt-8">
          <h2 className="titre mb-4 text-2xl">Événements</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {r.evenements.map((e) => (
              <CarteEvenement key={e.slug} e={e} />
            ))}
          </div>
        </section>
      )}
      {r && r.opportunites.length > 0 && (
        <section className="mt-8">
          <h2 className="titre mb-4 text-2xl">Opportunités</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {r.opportunites.map((o) => (
              <CarteOpportunite key={o.slug} o={o} maintenant={maintenant} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
