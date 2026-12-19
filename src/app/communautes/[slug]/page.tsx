import { NoteEvenement } from "@/components/etoiles";
import { resumeNotes } from "@/lib/archives-regles";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { EnAnglais } from "@/components/en-anglais";
import { io } from "next/cache";
import { Suspense } from "react";
import { ListeEvenements } from "@/components/evenements";
import { evenementsCommunaute, jourCourt, maintenantMs } from "@/lib/evenements";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte, Monogramme } from "@/components/ui";
import { communautePublique, galerieCommunaute, initiales, prochesDe, RESEAUX, type Reseaux } from "@/lib/communautes";
import { accentCommunaute } from "@/lib/identite-communaute";
import { communauteTerrain, fondCommunaute, photoCommunaute, visuelLogoCommunaute } from "@/lib/terrain";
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
export default function PageCommunaute({ params, searchParams }: PageProps<"/communautes/[slug]">) {
  return (
    <>
      <EntetePublic />
      <Suspense fallback={<div className="mx-auto w-full max-w-5xl px-5 py-10"><Chargement /></div>}>
        <Vitrine params={params} searchParams={searchParams} />
      </Suspense>
      <PiedDePage />
    </>
  );
}

async function Vitrine({ params, searchParams }: PageProps<"/communautes/[slug]">) {
  const [{ slug }, { adhesion }] = await Promise.all([params, searchParams]);
  const c = await communautePublique(slug);
  if (!c) notFound();
  const accent = accentCommunaute(c.couleurAccent);
  const reseaux = (c.reseaux ?? {}) as Reseaux;
  await io(); // séparation « à venir / passés » selon l'heure actuelle
  const maintenant = maintenantMs();
  const [evenements, conventionnee, proches, photos, intervenants] = await Promise.all([
    evenementsCommunaute(c.id),
    estConventionnee(c.id, maintenant),
    prochesDe(c),
    galerieCommunaute(c.id, maintenant),
    db.intervenant.findMany({
      where: { statut: "public", OR: [{ communauteId: c.id }, { evenements: { some: { evenement: { communauteId: c.id, statut: "publie" } } } }] },
      select: { slug: true, nom: true, fonction: true },
      orderBy: [{ nom: "asc" }, { slug: "asc" }],
      take: 8,
    }),
  ]);
  const aVenir = evenements.filter((e) => e.fin.getTime() >= maintenant).reverse();
  const passes = evenements.filter((e) => e.fin.getTime() < maintenant);
  const inscriptionsTotal = evenements.reduce((n, e) => n + e._count.inscriptions, 0);
  const parAnnee = new Map<number, typeof passes>();
  for (const e of passes) parAnnee.set(e.debut.getUTCFullYear(), [...(parAnnee.get(e.debut.getUTCFullYear()) ?? []), e]);
  const liens = [["site", c.siteWeb] as const, ...RESEAUX.map((r) => [r, reseaux[r]] as const)].filter(
    (l): l is readonly [keyof typeof LIBELLE_RESEAU, string] => Boolean(l[1]),
  );

  return (
    <main className="flex-1 pb-12">
      <div aria-hidden className="relative h-40 overflow-hidden rounded-b-[34px] bg-bloc sm:h-56" style={{ backgroundImage: `url("${fondCommunaute(c)}")`, backgroundSize: "cover", backgroundPosition: "right center" }}>
        <span className="absolute inset-x-0 bottom-0 h-1.5" style={{ backgroundColor: accent }} />
      </div>
      <div className="mx-auto w-full max-w-5xl px-5 sm:px-10">
        <div className="relative flex flex-wrap items-end justify-between gap-2">
          <div className="-mt-10 w-fit rounded-[26px] border-4 border-fond bg-surface">
            <Monogramme texte={initiales(c.nom)} taille="lg" logo={visuelLogoCommunaute(c)} />
          </div>
          <Link href="/communautes" className="inline-flex min-h-11 items-center text-sm font-bold text-lien">← Toutes les communautés</Link>
        </div>
        <h1 className="titre mt-3 break-words text-4xl sm:text-5xl">{c.nom}</h1>
        <div id="adhesion" className="mt-4 flex scroll-mt-6 flex-wrap items-center gap-3">
          <Suspense fallback={<div className="h-12 animate-pulse rounded-full bg-trait" />}>
            <ActionAdhesion communauteId={c.id} slug={c.slug} validation={c.modeAdhesion === "validation"} configuration={c.questionsAdhesion} erreur={typeof adhesion === "string" ? adhesion : undefined} />
            <SuivreCommunaute communauteId={c.id} slug={c.slug} nom={c.nom} />
          </Suspense>
        </div>
        <p className="mt-2 max-w-xl text-sm text-encre-2">L’adhésion et le suivi par email sont indépendants. Seul le nombre de membres est public.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {c.themes.map((theme) => <span key={theme} className="rounded-full px-3 py-1.5 text-sm font-bold" style={{ backgroundColor: `${accent}22` }}>{theme}</span>)}
          {c.frequence && <span className="rounded-full border border-trait px-3 py-1.5 text-sm font-semibold">Rythme : {c.frequence}</span>}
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
            <SurLeTerrain slug={c.slug} nom={c.nom} accent={accent} />
            <section aria-labelledby="titre-avenir">
              <h2 id="titre-avenir" className="titre text-xl">Prochains <em>rendez-vous</em></h2>
              <div className="mt-3">
                {aVenir.length > 0 ? (
                  <ListeEvenements evenements={aVenir} />
                ) : <p className="text-sm text-encre-2">Aucun rendez-vous annoncé pour le moment.</p>}
              </div>
            </section>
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
                    <ol className="grid gap-2 border-s-2 border-trait ps-3" style={{ borderColor: accent }}>
                      {liste.map((e) => (
                        <li key={e.slug}>
                          <Link href={`/evenements/${e.slug}`} className="block rounded-carte bg-surface p-3.5 shadow-carte hover:text-lien">
                            <span className="etiquette"><time dateTime={e.debut.toISOString()}>{jourCourt(e.debut)}</time> · {e.format}</span>
                            <b className="block font-titre text-base font-bold uppercase">{e.titre}</b>
                            {e.avis.length > 0 && (
                              <span className="mt-1 block">
                                <NoteEvenement note={resumeNotes(e.avis.map((a) => a.note))} />
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))
              )}
            </section>
            {photos.length > 0 && (
              <section aria-labelledby="titre-galerie">
                <h2 id="titre-galerie" className="titre text-xl">En <em>images</em></h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {photos.map(p => (
                    <li key={p.id} className="overflow-hidden rounded-carte bg-surface shadow-carte">
                      <Link href={`/evenements/${p.evenement.slug}`} className="block">
                        <div className="relative aspect-[4/3]">
                          <Image src={p.url} alt={p.description ?? ""} fill unoptimized className="object-cover" />
                        </div>
                        <span className="block p-3 text-sm font-semibold">{p.evenement.titre}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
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
            {intervenants.length > 0 && (
              <section aria-labelledby="titre-intervenants">
                <Carte className="p-4">
                  <h2 id="titre-intervenants" className="titre text-xl">Les <em>intervenants</em></h2>
                  <ul className="mt-2 divide-y divide-trait">
                    {intervenants.map(i => (
                      <li key={i.slug}>
                        <Link className="block min-h-11 py-2 text-sm font-bold text-lien" href={`/intervenants/${i.slug}`}>
                          {i.nom}{i.fonction && <span className="block font-normal text-encre-2">{i.fonction}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Carte>
              </section>
            )}
            {liens.length > 0 && (
              <Carte className="p-4">
                <p className="etiquette mb-2">Retrouver la communauté</p>
                <ul className="grid gap-1">
                  {liens.map(([nom, url]) => (
                    <li key={nom}>
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-lien">
                        {LIBELLE_RESEAU[nom]} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </Carte>
            )}
          </aside>
        </div>
        {proches.length > 0 && (
          <section aria-labelledby="titre-proches" className="mt-10">
            <h2 id="titre-proches" className="titre text-xl">Communautés <em>proches</em></h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {proches.map(p => (
                <li key={p.slug}>
                  <Link href={`/communautes/${p.slug}`} className="flex h-full items-center gap-3 rounded-carte border-s-4 bg-surface p-3 shadow-carte hover:text-lien" style={{ borderColor: accentCommunaute(p.couleurAccent) }}>
                    <Monogramme texte={initiales(p.nom)} logo={visuelLogoCommunaute(p)} />
                    <span><b className="block">{p.nom}</b><span className="text-sm text-encre-2">{p.themes.join(" · ")}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}

async function NombreMembres({ communauteId }: { communauteId: string }) {
  const n = await db.membreCommunaute.count({ where: { communauteId, statut: "membre" } });
  return <Carte className="p-4"><b className="block font-titre text-3xl font-extrabold">{n}</b><span className="text-xs font-semibold text-encre-2">{n === 1 ? "membre" : "membres"} sur Agora Tech</span></Carte>;
}

// Temps forts réels de la communauté, repérés sur ses canaux officiels (src/lib/terrain.ts).
function SurLeTerrain({ slug, nom, accent }: { slug: string; nom: string; accent: string }) {
  const terrain = communauteTerrain({ slug, nom });
  if (!terrain) return null;
  const photo = photoCommunaute(terrain.slug);
  return (
    <section aria-labelledby="titre-terrain" className="overflow-hidden rounded-carte bg-surface shadow-carte">
      {photo && (
        <figure className={`relative aspect-[16/7] ${photo.visuel ? "bg-[#161519]" : "bg-bloc"}`}>
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 40rem, 100vw" className={photo.visuel ? "object-contain" : "object-cover"} />
          <figcaption className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
            Photo : <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{photo.credit}</a>
          </figcaption>
        </figure>
      )}
      <div className="p-5">
        <h2 id="titre-terrain" className="titre text-xl">Sur le <em>terrain</em></h2>
        <ol className="mt-3 grid gap-2 border-s-2 ps-3" style={{ borderColor: accent }}>
          {terrain.tempsForts.map((t) => (
            <li key={t.titre}>
              <span className="etiquette">{t.dateLibelle} · {t.lieu}</span>
              <a href={t.source} target="_blank" rel="noopener noreferrer" className="block font-titre text-base font-bold uppercase hover:text-lien">{t.titre} <span aria-hidden>↗</span></a>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-encre-2">Rendez-vous publiés par la communauté sur ses propres canaux, hors réservation Agora Tech.</p>
      </div>
    </section>
  );
}
