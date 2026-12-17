import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { EnAnglais } from "@/components/en-anglais";
import { io } from "next/cache";
import { Suspense } from "react";
import { ListeEvenements } from "@/components/evenements";
import { evenementsCommunaute, jourCourt, maintenantMs } from "@/lib/evenements";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte, Monogramme } from "@/components/ui";
import { communautePublique, initiales, RESEAUX, type Reseaux } from "@/lib/communautes";
import { estConventionnee } from "@/lib/animation";
import { ActionAdhesion } from "./adhesion-form";
import { db } from "@/lib/db";
import { SuivreCommunaute } from "./suivre";

const LIBELLE_RESEAU: Record<(typeof RESEAUX)[number] | "site", string> = {
  site: "Site web",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  x: "X",
  instagram: "Instagram",
  github: "GitHub",
  whatsapp: "WhatsApp",
};

export async function generateMetadata({ params }: PageProps<"/communautes/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = await communautePublique(slug);
  return c ? { title: c.nom, description: c.description.slice(0, 160) } : { title: "Communauté introuvable" };
}

// P-04 Page vitrine d'une communauté.
export default function PageCommunaute({ params }: PageProps<"/communautes/[slug]">) {
  return (
    <>
      <EntetePublic />
      <Suspense fallback={<div className="mx-auto w-full max-w-5xl px-5 py-10"><Chargement /></div>}>
        <Vitrine params={params} />
      </Suspense>
      <PiedDePage />
    </>
  );
}

async function Vitrine({ params }: Pick<PageProps<"/communautes/[slug]">, "params">) {
  const { slug } = await params;
  const c = await communautePublique(slug);
  if (!c) notFound();
  const reseaux = (c.reseaux ?? {}) as Reseaux;
  await io(); // séparation « à venir / passés » selon l'heure actuelle
  const evenements = await evenementsCommunaute(c.id);
  const maintenant = maintenantMs();
  const conventionnee = await estConventionnee(c.id, maintenant);
  const aVenir = evenements.filter((e) => e.fin.getTime() >= maintenant).reverse();
  const passes = evenements.filter((e) => e.fin.getTime() < maintenant);
  const inscriptionsTotal = evenements.reduce((n, e) => n + e._count.inscriptions, 0);
  const parAnnee = new Map<number, typeof passes>();
  for (const e of passes) parAnnee.set(e.debut.getUTCFullYear(), [...(parAnnee.get(e.debut.getUTCFullYear()) ?? []), e]);
  const liens = [["site", c.siteWeb] as const, ...RESEAUX.map((r) => [r, reseaux[r]] as const)].filter(
    (l): l is readonly [keyof typeof LIBELLE_RESEAU, string] => Boolean(l[1]),
  );

  return (
    <main className="flex-1">
      <div aria-hidden className="relative h-48 overflow-hidden rounded-b-[34px] bg-bloc sm:h-64" style={{ backgroundImage: `radial-gradient(260px 180px at 80% 30%, ${c.couleurAccent ?? "#91DAFF"}88, transparent 70%), radial-gradient(240px 200px at 15% 90%, #1E73BE99, transparent 70%)` }}>
        <span className="absolute -right-8 -top-20 size-72 rounded-full border-[26px] opacity-40" style={{ borderColor: c.couleurAccent ?? "#91DAFF" }} />
        <span className="absolute bottom-3 left-[30%] size-24 rounded-full opacity-20" style={{ backgroundColor: c.couleurAccent ?? "#91DAFF" }} />
      </div>
      <div className="mx-auto w-full max-w-5xl px-5 sm:px-10">
        <div className="-mt-12 rounded-[30px] border-4 border-fond inline-block">
          <Monogramme texte={initiales(c.nom)} taille="lg" logo={c.logo} />
        </div>
        <h1 className="titre mt-3 text-4xl sm:text-5xl">{c.nom}</h1>
        <p className="etiquette mt-2">{c.themes.join(" · ")}</p>
        <div id="adhesion" className="mt-4 flex flex-wrap items-center gap-3">
          <Suspense fallback={<div className="h-12 animate-pulse rounded-full bg-trait" />}>
            <ActionAdhesion communauteId={c.id} slug={c.slug} />
            <SuivreCommunaute communauteId={c.id} slug={c.slug} nom={c.nom} />
          </Suspense>
        </div>
        <p className="mt-2 max-w-xl text-sm text-encre-2">En adhérant, tu reçois les nouvelles de la communauté. Ton nom ne sera jamais affiché publiquement sans ton accord.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {c.themes.map((theme) => <span key={theme} className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ backgroundColor: `${c.couleurAccent ?? "#1E73BE"}22`, color: "var(--encre)" }}>{theme}</span>)}
          {c.frequence && <span className="rounded-full border border-trait px-3 py-1.5 text-xs font-semibold">Rencontres · {c.frequence}</span>}
        </div>
        {conventionnee && (
          <p className="mt-3 inline-flex rounded-full bg-ift px-3 py-1.5 font-mono text-xs font-semibold text-white uppercase">Partenaire conventionné IFT</p>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="grid content-start gap-6">
            <section aria-labelledby="titre-apropos">
              <h2 id="titre-apropos" className="titre text-xl">
                À <em>propos</em>
              </h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed">{c.description}</p>
              {c.descriptionEn && <EnAnglais texte={c.descriptionEn} />}
            </section>
            {aVenir.length > 0 && (
              <section aria-labelledby="titre-avenir">
                <h2 id="titre-avenir" className="titre text-xl">
                  À <em>venir</em>
                </h2>
                <div className="mt-3">
                  <ListeEvenements evenements={aVenir} />
                </div>
              </section>
            )}
            <section aria-labelledby="titre-historique">
              <h2 id="titre-historique" className="titre text-xl">
                <em>Historique</em>
              </h2>
              {passes.length === 0 ? (
                <Carte className="mt-3 p-5">
                  <p className="text-sm text-encre-2">Les événements passés de la communauté à l&apos;IFT apparaîtront ici, année par année.</p>
                </Carte>
              ) : (
                [...parAnnee.entries()].map(([annee, liste]) => (
                  <div key={annee} className="mt-3">
                    <p className="mb-2 font-mono text-sm font-semibold text-lien">{annee}</p>
                    <ul className="grid gap-2">
                      {liste.map((e) => (
                        <li key={e.slug}>
                          <Link href={`/evenements/${e.slug}`} className="block rounded-carte bg-surface p-3.5 shadow-carte hover:text-lien">
                            <span className="etiquette">{jourCourt(e.debut)} · {e._count.inscriptions} inscrits</span>
                            <b className="block font-titre text-base font-bold uppercase">{e.titre}</b>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </section>
          </div>

          <aside className="grid content-start gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Carte className="p-4">
                <b className="block font-titre text-3xl font-extrabold">{evenements.length}</b>
                <span className="text-xs font-semibold text-encre-2">événements à l&apos;IFT</span>
              </Carte>
              <Carte className="p-4">
                <b className="block font-titre text-3xl font-extrabold">{inscriptionsTotal}</b>
                <span className="text-xs font-semibold text-encre-2">inscriptions</span>
              </Carte>
            </div>
            <NombreMembres communauteId={c.id} />
            {liens.length > 0 && (
              <Carte className="p-4">
                <p className="etiquette mb-2">Retrouver la communauté</p>
                <ul className="grid gap-1">
                  {liens.map(([nom, url]) => (
                    <li key={nom}>
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center font-semibold text-lien">
                        {LIBELLE_RESEAU[nom]} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </Carte>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}

async function NombreMembres({ communauteId }: { communauteId: string }) {
  const n = await db.membreCommunaute.count({ where: { communauteId, statut: "membre" } });
  return <Carte className="p-4"><b className="block font-titre text-3xl font-extrabold">{n}</b><span className="text-xs font-semibold text-encre-2">membres · seuls les nombres sont publics</span></Carte>;
}
