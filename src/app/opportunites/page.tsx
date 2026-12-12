import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { CarteOpportunite } from "@/components/opportunites";
import { maintenantMs } from "@/lib/evenements";
import Link from "next/link";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { debutDuJour, opportunitesOuvertes } from "@/lib/opportunites";
import { pertinence } from "@/lib/opportunites-cible";
import { STATUTS } from "@/lib/passeports";
import { lireSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Opportunités",
  description: "Appels à projets, bourses, résidences et concours pour les communautés tech de Lomé.",
};

// P-08 Opportunités.
export default function PageOpportunites({ searchParams }: PageProps<"/opportunites">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Appels, bourses, concours</p>
        <h1 className="titre mt-2 mb-8 text-4xl sm:text-5xl">
          Les <em>opportunités</em>
        </h1>
        <Suspense fallback={<Chargement lignes={3} />}>
          <Liste searchParams={searchParams} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

const texte = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Liste({ searchParams }: { searchParams: PageProps<"/opportunites">["searchParams"] }) {
  await io(); // les dates limites se comparent à aujourd'hui
  const sp = await searchParams;
  const maintenant = maintenantMs();
  const toutes = await opportunitesOuvertes(debutDuJour(maintenant));
  const theme = (THEMES as readonly string[]).includes(texte(sp.theme)) ? texte(sp.theme) : "";
  const situation = texte(sp.pour) in STATUTS ? texte(sp.pour) : "";
  const liste = toutes.filter((o) => (!theme || o.themes.includes(theme)) && (!situation || o.situations.length === 0 || o.situations.includes(situation)));
  const filtre = Boolean(theme || situation);
  const choix = "min-h-11 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-sm";
  return (
    <>
      {!filtre && (
        <Suspense fallback={null}>
          <PourToi opportunites={toutes} maintenant={maintenant} />
        </Suspense>
      )}
      <form className="mb-6 flex flex-wrap items-end gap-2" aria-label="Filtrer les opportunités">
        <label className="grid gap-1">
          <span className="libelle">Thème</span>
          <select name="theme" defaultValue={theme} className={choix}>
            <option value="">Tous</option>
            {THEMES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="libelle">Je suis</span>
          <select name="pour" defaultValue={situation} className={choix}>
            <option value="">Tous les profils</option>
            {Object.entries(STATUTS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button className="min-h-11 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">Filtrer</button>
        {filtre && (
          <Link href="/opportunites" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-lien">
            Tout afficher
          </Link>
        )}
      </form>
      {liste.length === 0 ? (
        <p className="text-encre-2">{filtre ? "Aucune opportunité ouverte pour ces critères." : "Aucune opportunité ouverte pour l'instant. Elles sont aussi annoncées dans la lettre d'info."}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {liste.map((o) => (
            <CarteOpportunite key={o.slug} o={o} maintenant={maintenant} />
          ))}
        </div>
      )}
    </>
  );
}

// « Pour toi » : selon le passeport (situation), les communautés suivies ou animées, et les thèmes des événements suivis.
async function PourToi({ opportunites, maintenant }: { opportunites: Awaited<ReturnType<typeof opportunitesOuvertes>>; maintenant: number }) {
  const session = await lireSession();
  if (!session || opportunites.length === 0) return null;
  const userId = session.user.id;
  const [passeport, suivis, gerees, presences] = await Promise.all([
    db.passeport.findUnique({ where: { userId }, select: { statut: true } }),
    db.suiviCommunaute.findMany({ where: { userId }, select: { communauteId: true } }),
    db.responsableCommunaute.findMany({ where: { userId }, select: { communauteId: true } }),
    db.presence.findMany({ where: { userId }, select: { evenement: { select: { themes: true, communauteId: true } } }, take: 50, orderBy: { scanneeLe: "desc" } }),
  ]);
  const profil = {
    situation: passeport?.statut ?? null,
    communautes: new Set([...suivis, ...gerees].map((x) => x.communauteId).concat(presences.map((p) => p.evenement.communauteId))),
    themes: new Set(presences.flatMap((p) => p.evenement.themes)),
  };
  const choisies = opportunites
    .map((o) => ({ o, score: pertinence(o, profil) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  if (!choisies.length) return null;
  return (
    <section aria-labelledby="titre-pour-toi" className="mb-10">
      <h2 id="titre-pour-toi" className="titre text-2xl">
        Pour <em>toi</em>
      </h2>
      <p className="mt-1 text-sm text-encre-2">Selon ton passeport, les communautés que tu suis et les événements où tu es venu·e.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {choisies.map(({ o }) => (
          <CarteOpportunite key={o.slug} o={o} maintenant={maintenant} />
        ))}
      </div>
    </section>
  );
}
