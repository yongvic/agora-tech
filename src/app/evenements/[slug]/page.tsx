import { RangeeEtoiles } from "@/components/etoiles";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { JaugePlaces } from "@/components/evenements";
import { Carte, Monogramme } from "@/components/ui";
import { visuelLogoCommunaute } from "@/lib/terrain";
import { db } from "@/lib/db";
import { initiales } from "@/lib/communautes";
import { accentCommunaute } from "@/lib/identite-communaute";
import { evenementPublic, heure, jourLong, plage, maintenantMs, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { rangAttente } from "@/lib/inscriptions";
import { apresPublic, assurerAttestation, CRITERES, droitAvis, TYPES_MEDIA } from "@/lib/apres";
import { lireSession } from "@/lib/session";
import { Partage } from "@/components/partage";
import { EnAnglais } from "@/components/en-anglais";
import { CompteARebours } from "@/components/compte-a-rebours";
import { AjoutAgenda } from "@/components/ajout-agenda";
import { CarteLieu } from "@/components/carte-lieu";
import { LIEU_IFT } from "@/lib/lieu";
import { intervenantsEvenement } from "@/lib/intervenants";
import { origineSite } from "@/lib/site";
import { BoutonDesinscription, BoutonInscription } from "../boutons";

export async function generateMetadata({ params }: PageProps<"/evenements/[slug]">): Promise<Metadata> {
  const e = await evenementPublic((await params).slug);
  return e ? { title: e.titre, description: e.description.slice(0, 160) } : { title: "Événement introuvable" };
}

// P-05 / P-06 Page d'un événement.
export default function PageEvenement({ params }: PageProps<"/evenements/[slug]">) {
  return (
    <>
      <EntetePublic />
      <Suspense fallback={<div className="mx-auto w-full max-w-5xl px-5 py-10"><Chargement /></div>}>
        <Contenu params={params} />
      </Suspense>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/evenements/[slug]">, "params">) {
  const e = await evenementPublic((await params).slug);
  if (!e || !STATUTS_ORGANISATRICE.includes(e.communaute.statut)) notFound();
  await io(); // « terminé » dépend de l'heure actuelle : calculé à chaque requête
  const inscrits = e._count?.inscriptions ?? 0;
  const termine = e.fin.getTime() < maintenantMs();
  const accent = accentCommunaute(e.communaute.couleurAccent);
  const apres = termine && e.statut === "publie" ? await apresPublic(e.id, e.slug) : null;
  const ouvert = e.statut === "publie" && !termine;

  return (
    <main className="flex-1">
      <div className="rounded-b-[34px] border-t-4 bg-bloc px-5 pt-6 pb-20 text-sur-bloc sm:px-10 sm:pt-10 sm:pb-24" style={{ borderColor: accent, backgroundImage: `radial-gradient(300px 200px at 85% 20%, ${accent}33, transparent 75%)` }}>
        <div className="mx-auto max-w-5xl">
          <p className="etiquette !text-sur-bloc/70">
            {e.format} · {e.themes.join(" · ")}
          </p>
          <div className="flex items-start justify-between gap-4">
            <h1 className="titre mt-3 max-w-3xl min-w-0 text-4xl sm:text-6xl">{e.titre}</h1>
            {/* Téléphone : vignette de l'affiche à côté du titre, l'inscription reste juste en dessous. */}
            {e.affiche && (
              <a href={e.affiche} target="_blank" rel="noopener" className="mt-3 shrink-0 lg:hidden" aria-label="Voir l'affiche en grand (nouvel onglet)">
                {/* eslint-disable-next-line @next/next/no-img-element -- affiche déjà compressée à l'envoi */}
                <img src={e.affiche} alt={`Affiche : ${e.titre}`} className="aspect-[4/5] w-20 rounded-xl object-cover shadow-carte sm:w-28" />
              </a>
            )}
          </div>
          {/* La date absolue d'abord : un lien reçu sur WhatsApp doit dire quand et où sans défiler. */}
          <p className="mt-3 text-base font-semibold first-letter:uppercase">
            <time dateTime={e.debut.toISOString()}>{jourLong(e.debut)} · {plage(e.debut, e.fin)}</time>
            <span className="block font-normal text-sur-bloc/85">{e.salle?.nom ?? "Institut français du Togo"}, Institut français du Togo</span>
          </p>
          {e.statut === "annule" && <p className="mt-4 inline-block rounded-full bg-danger px-3 py-1 text-sm font-bold">Événement annulé</p>}
          {termine && e.statut !== "annule" && <p className="mt-4 inline-block rounded-full bg-sur-bloc/15 px-3 py-1 text-sm font-semibold">Événement terminé</p>}
          {!termine && e.statut === "publie" && (
            <div className="mt-4">
              <CompteARebours debut={e.debut.toISOString()} fin={e.fin.toISOString()} />
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto -mt-14 grid w-full max-w-5xl grid-cols-1 gap-5 px-5 pb-12 sm:px-10 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="grid gap-5">
          <Carte className="grid gap-4 p-5 sm:grid-cols-3">
            <Info titre={jourLong(e.debut)} sous="Date" />
            <Info titre={plage(e.debut, e.fin)} sous="Horaires (heure de Lomé)" />
            <Info titre={e.salle?.nom ?? "Institut français du Togo"} sous="Institut français du Togo, Lomé" />
            {!termine && e.statut === "publie" && (
              <div className="border-t border-trait pt-2 sm:col-span-3">
                <AjoutAgenda slug={e.slug} titre={e.titre} debut={e.debut} fin={e.fin} lieu={`${e.salle?.nom ? `${e.salle.nom}, ` : ""}${LIEU_IFT}`} url={`${origineSite()}/evenements/${e.slug}`} />
              </div>
            )}
            <details className="sm:col-span-3">
              <summary className="cursor-pointer text-sm font-bold">Comment venir</summary>
              <div className="mt-2">
                <CarteLieu />
                <Link href="/lieux" className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-lien">Les salles de l&apos;IFT →</Link>
              </div>
            </details>
          </Carte>
          {e.communaute.statut === "validee" ? (
            <Link href={`/communautes/${e.communaute.slug}`} className="flex items-center gap-3 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
              <Organisateur nom={e.communaute.nom} logo={e.communaute.logo} />
            </Link>
          ) : (
            // Communauté suspendue : sa page n'est plus publique, l'événement maintenu reste affiché.
            <div className="flex items-center gap-3 rounded-carte bg-surface p-4 shadow-carte">
              <Organisateur nom={e.communaute.nom} logo={e.communaute.logo} />
            </div>
          )}
          <section aria-labelledby="titre-programme">
            <h2 id="titre-programme" className="titre text-xl">
              Au <em>programme</em>
            </h2>
            <p className="mt-3 whitespace-pre-line leading-relaxed">{e.description}</p>
            {e.descriptionEn && <EnAnglais titre={e.titreEn} texte={e.descriptionEn} />}
          </section>
          <Suspense fallback={null}>
            <Intervenants evenementId={e.id} />
          </Suspense>
          {apres && <Apres apres={apres} />}
        </div>

        {/* Sur téléphone, l'inscription vient juste sous le titre : c'est l'action principale de la page. */}
        <div className="order-first grid gap-4 lg:order-none lg:sticky lg:top-6">
          {e.affiche && (
            <a href={e.affiche} target="_blank" rel="noopener" className="hidden lg:block" aria-label="Voir l'affiche en grand (nouvel onglet)">
              {/* eslint-disable-next-line @next/next/no-img-element -- affiche déjà compressée à l'envoi */}
              <img src={e.affiche} alt={`Affiche : ${e.titre}`} loading="lazy" className="w-full rounded-carte shadow-carte" />
            </a>
          )}
          <Carte className="grid gap-4 p-5">
            {ouvert ? (
              <div className="grid gap-1">
                <JaugePlaces grand capacite={e.capacite} inscrits={inscrits} />
                <p className="text-sm text-encre-2">{inscrits} inscrit{inscrits > 1 ? "s" : ""} sur {e.capacite} places</p>
              </div>
            ) : termine && e.statut === "publie" ? (
              <p className="text-base text-encre-2">{inscrits} personne{inscrits > 1 ? "s" : ""} inscrite{inscrits > 1 ? "s" : ""}</p>
            ) : null}
            {e.statut === "publie" && !termine ? (
              <Suspense fallback={<div className="h-12 animate-pulse rounded-full bg-trait" />}>
                <EtatInscription evenementId={e.id} slug={e.slug} complet={inscrits >= e.capacite} commence={e.debut.getTime() <= maintenantMs()} />
              </Suspense>
            ) : termine && e.statut === "publie" ? (
              <Suspense fallback={<div className="h-12 animate-pulse rounded-full bg-trait" />}>
                <ActionsParticipant evenementId={e.id} slug={e.slug} />
              </Suspense>
            ) : (
              <p className="text-sm text-encre-2">Les inscriptions sont fermées.</p>
            )}
            {apres && apres.presents > 0 && <p className="text-sm text-encre-2">{apres.presents} présent{apres.presents > 1 ? "s" : ""} vérifié{apres.presents > 1 ? "s" : ""} à l&apos;entrée</p>}
            {/* Accueil et invitation n'ont de sens que tant que l'on peut encore venir. */}
            {ouvert && (
              <>
                <p className="text-base text-encre-2">Inscription gratuite. Accueil 30 minutes avant, à partir de {heure(new Date(e.debut.getTime() - 30 * 60_000))}.</p>
                <div className="border-t border-trait pt-3">
                  <p className="libelle mb-2">Inviter quelqu&apos;un</p>
                  <Partage slug={e.slug} titre={e.titre} />
                </div>
              </>
            )}
          </Carte>
        </div>
      </div>
    </main>
  );
}

type DonneesApres = Awaited<ReturnType<typeof apresPublic>>;

// P-06 Après l'événement : compte rendu, médias, avis vérifiés.
function Apres({ apres }: { apres: DonneesApres }) {
  return (
    <>
      {apres.compteRendu && (
        <section aria-labelledby="titre-cr">
          <h2 id="titre-cr" className="titre text-xl">
            Compte <em>rendu</em>
          </h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed">{apres.compteRendu.contenu}</p>
          {apres.compteRendu.contenuEn && <EnAnglais texte={apres.compteRendu.contenuEn} />}
        </section>
      )}
      {apres.photos.length > 0 && (
        <section aria-labelledby="titre-photos">
          <h2 id="titre-photos" className="titre text-xl">
            En <em>images</em>
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {apres.photos.map((p, i) => (
              <li key={p.id}>
                <a href={p.url} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl" aria-label={`Ouvrir la photo ${i + 1} en grand (nouvel onglet)`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- photo déjà réduite à 1 600 px à l'envoi */}
                  <img
                    src={p.url}
                    alt={p.description ?? `Photo ${i + 1} de l'événement`}
                    width={p.largeur ?? 1600}
                    height={p.hauteur ?? 1200}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition-transform hover:scale-[1.03]"
                  />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {apres.medias.length > 0 && (
        <section aria-labelledby="titre-medias">
          <h2 id="titre-medias" className="titre text-xl">
            Supports <em>&amp; liens</em>
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {apres.medias.map((m) => (
              <li key={m.id}>
                <a href={m.url} target="_blank" rel="noopener noreferrer" className="block rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
                  <span className="etiquette">{TYPES_MEDIA[m.type as keyof typeof TYPES_MEDIA] ?? m.type}</span>
                  <b className="block">{m.titre} ↗</b>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="titre-avis">
        <h2 id="titre-avis" className="titre text-xl">
          Avis <em>vérifiés</em>
        </h2>
        {apres.avis.length === 0 ? (
          <p className="mt-3 text-sm text-encre-2">Pas encore d&apos;avis. Seules les personnes présentes peuvent en donner.</p>
        ) : (
          <Carte className="mt-3 p-5">
            <div className="flex items-center gap-4">
              <b className="font-titre text-5xl font-extrabold">{String(apres.note).replace(".", ",")}</b>
              <span>
                {apres.note !== null && <RangeeEtoiles valeur={apres.note} />}
                <span className="block font-semibold">sur 5 · {apres.avis.length} avis</span>
                <span className="text-sm text-encre-2">{apres.recommandent} recommande{apres.recommandent > 1 ? "nt" : ""} l&apos;événement</span>
              </span>
            </div>
            <div className="mt-4 grid gap-1.5">
              {Object.entries(CRITERES).map(([cle, libelle]) => {
                const v = apres.criteres[cle as keyof typeof CRITERES];
                return v === null ? null : (
                  <div key={cle} className="grid grid-cols-[110px_1fr_32px] items-center gap-2 text-sm">
                    <span>{libelle}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-trait">
                      <span className="block h-full rounded-full bg-encre" style={{ width: `${(v / 5) * 100}%` }} />
                    </span>
                    <b className="font-mono text-xs">{String(v).replace(".", ",")}</b>
                  </div>
                );
              })}
            </div>
            {apres.resumeAvis && (
              <div className="mt-4 rounded-xl bg-laterite-doux p-4">
                <p className="etiquette">Ce que les participants ont retenu</p>
                <p className="mt-1 text-sm leading-relaxed">{apres.resumeAvis}</p>
                <p className="mt-1 text-xs text-encre-2">Résumé rédigé par l&apos;IA à partir des avis vérifiés.</p>
              </div>
            )}
            <ul className="mt-4 grid gap-3">
              {apres.avis
                .filter((a) => a.commentaire)
                .slice(0, 20)
                .map((a) => (
                  <li key={a.id} className="border-t border-trait pt-3">
                    <p className="flex justify-between text-sm">
                      <b>{a.auteur}</b>
                      <span className="font-mono text-xs text-lien">{a.note}/5</span>
                    </p>
                    <p className="mt-1 text-sm">{a.commentaire}</p>
                  </li>
                ))}
            </ul>
          </Carte>
        )}
      </section>
    </>
  );
}

// Intervenants de l'annuaire (fiches publiées avec leur accord).
async function Intervenants({ evenementId }: { evenementId: string }) {
  const liste = await intervenantsEvenement(evenementId);
  if (!liste.length) return null;
  return (
    <section aria-labelledby="titre-intervenants">
      <h2 id="titre-intervenants" className="titre text-xl">
        Les <em>intervenants</em>
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {liste.map((i) => (
          <li key={i.slug}>
            <Link href={`/intervenants/${i.slug}`} className="flex items-center gap-3 rounded-carte bg-surface p-3 shadow-carte hover:ring-2 hover:ring-laterite/40">
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bloc font-titre font-extrabold text-sur-bloc">
                {initiales(i.nom)}
              </span>
              <span className="min-w-0">
                <b className="block">{i.nom}</b>
                {i.fonction && <span className="block truncate text-sm text-encre-2">{i.fonction}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Après l'événement, pour une personne présente : donner son avis, télécharger son attestation.
async function ActionsParticipant({ evenementId, slug }: { evenementId: string; slug: string }) {
  const session = await lireSession();
  // Le bandeau dit déjà « Événement terminé » : ici, seulement ce que la personne peut encore faire.
  if (!session) {
    return (
      <Link href={`/connexion?suite=/evenements/${slug}`} className="inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-trait px-5 text-base font-bold">
        Tu y étais ? Connecte-toi pour ton avis et ton attestation
      </Link>
    );
  }
  const [peutNoter, attestation, dejaNote] = await Promise.all([
    droitAvis(session.user.id, evenementId),
    assurerAttestation(evenementId, session.user.id),
    db.avis.count({ where: { evenementId, userId: session.user.id } }),
  ]);
  if (!attestation) return null;
  return (
    <div className="grid gap-2">
      {peutNoter && (
        <Link href={`/evenements/${slug}/avis`} className="inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-5 font-bold text-white">
          {dejaNote ? "Modifier mon avis" : "Donner mon avis"}
        </Link>
      )}
      <a href={`/attestations/${attestation.code}/pdf`} className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-trait px-5 text-sm font-bold">
        Télécharger mon attestation
      </a>
    </div>
  );
}

function Organisateur({ nom, logo }: { nom: string; logo: string | null }) {
  return (
    <>
      <Monogramme texte={initiales(nom)} logo={visuelLogoCommunaute({ nom, logo })} />
      <span>
        <span className="etiquette">Organisé par</span>
        <b className="block">{nom}</b>
      </span>
    </>
  );
}

function Info({ titre, sous }: { titre: string; sous: string }) {
  return (
    <div>
      <b className="block text-[15px] leading-tight first-letter:uppercase">{titre}</b>
      <span className="etiquette">{sous}</span>
    </div>
  );
}

// Bloc d'inscription : dépend de la personne connectée, donc lu à chaque requête.
async function EtatInscription({ evenementId, slug, complet, commence }: { evenementId: string; slug: string; complet: boolean; commence: boolean }) {
  const session = await lireSession();
  if (!session) {
    return (
      <Link
        href={`/connexion?suite=/evenements/${slug}`}
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-5 font-bold text-white"
      >
        {complet ? "Se connecter pour rejoindre la liste d'attente" : "Se connecter pour s'inscrire"}
      </Link>
    );
  }
  const ins = await db.inscription.findUnique({
    where: { evenementId_userId: { evenementId, userId: session.user.id } },
    select: { statut: true },
  });
  if (ins?.statut === "inscrit") {
    return (
      <div className="grid gap-1">
        <p className="rounded-xl bg-ift-doux px-3.5 py-3 text-sm font-semibold">Tu es inscrit·e. À bientôt à l&apos;IFT !</p>
        {/* Le QR est le geste du jour J : bouton principal. Libérer sa place reste possible, mais à l'écart. */}
        <Link href="/mon-espace/passeport" className="mt-1 inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-5 text-base font-bold text-white">Afficher mon QR d&apos;entrée</Link>
        {!commence && (
          <div className="mt-3 border-t border-trait pt-2">
            <BoutonDesinscription evenementId={evenementId} libelle="Je ne pourrai pas venir : libérer ma place" />
          </div>
        )}
      </div>
    );
  }
  if (ins?.statut === "en_attente") {
    const rang = await rangAttente(evenementId, session.user.id);
    return (
      <div className="grid gap-1">
        <p className="rounded-xl bg-alerte-doux px-3.5 py-3 text-sm font-semibold">
          Tu es sur la liste d&apos;attente{rang ? ` (position ${rang})` : ""}. Tu passes inscrit·e dès qu&apos;une place se libère.
        </p>
        {!commence && <BoutonDesinscription evenementId={evenementId} libelle="Quitter la liste d'attente" />}
      </div>
    );
  }
  return <BoutonInscription evenementId={evenementId} complet={complet} />;
}
