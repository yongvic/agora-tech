import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { db } from "@/lib/db";
import { jourCourt, maintenantMs, momentRelatif, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { assurerAttestation, DELAI_AVIS_JOURS } from "@/lib/apres";
import { exigerRole } from "@/lib/session";
import { Badges } from "@/components/animation";
import { badgesDe } from "@/lib/animation";
import { BandeauVerification } from "./verification";
import { quitterCommunaute } from "@/app/communautes/[slug]/adhesion";
import { BoutonAttente } from "@/components/bouton-attente";

export const metadata: Metadata = { title: "Mon espace" };

// U-01 Mon espace : mes prochains événements (inscrit ou en liste d'attente).
export default function MonEspace() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role } = await exigerRole("participant", "responsable", "partenaire", "admin_ift");
  await io();
  const inscriptions = await db.inscription.findMany({
    where: { userId: user.id, statut: { in: ["inscrit", "en_attente"] }, evenement: { fin: { gte: new Date() }, statut: "publie", communaute: { statut: { in: STATUTS_ORGANISATRICE } } } },
    orderBy: { evenement: { debut: "asc" } },
    select: { statut: true, evenement: { select: { slug: true, titre: true, debut: true, salle: { select: { nom: true } }, communaute: { select: { nom: true } } } } },
  });
  const communautesAdherentes = await db.membreCommunaute.findMany({ where: { userId: user.id }, orderBy: { demandeLe: "desc" }, select: { communauteId: true, statut: true, communaute: { select: { nom: true, slug: true, statut: true } } } });
  // Événements terminés où la personne était présente : avis à donner (30 jours) et attestations.
  const presences = await db.presence.findMany({
    where: { userId: user.id, evenement: { fin: { lt: new Date() }, statut: "publie" } },
    orderBy: { evenement: { debut: "desc" } },
    take: 50,
    select: { evenement: { select: { id: true, slug: true, titre: true, debut: true, fin: true, avis: { where: { userId: user.id }, select: { id: true } } } } },
  });
  const limiteAvis = maintenantMs() - DELAI_AVIS_JOURS * 86_400_000;
  const avisADonner = presences.filter((p) => p.evenement.avis.length === 0 && p.evenement.fin.getTime() > limiteAvis);
  // Lecture des attestations existantes ; seules les manquantes sont créées (une seule fois).
  const existantes = new Map(
    (await db.attestation.findMany({ where: { userId: user.id }, select: { evenementId: true, code: true } })).map((a) => [a.evenementId, a.code]),
  );
  const attestations = await Promise.all(
    presences.map(async (p) => ({
      code: existantes.get(p.evenement.id) ?? (await assurerAttestation(p.evenement.id, user.id))?.code,
      evenement: p.evenement,
    })),
  );

  const maintenant = maintenantMs();
  // Le prochain rendez-vous proche (en cours, ou dans les 36 h) passe avant tout : c'est là qu'il faut le QR.
  const proche = inscriptions.find((i) => i.statut === "inscrit" && i.evenement.debut.getTime() <= maintenant + 36 * 3600_000);
  const suivantes = inscriptions.filter((i) => i !== proche);
  const quand = (d: Date) => momentRelatif(d, maintenant);

  return (
    <CoquilleEspace user={user} role={role} titre={<>Mes <em>événements</em></>} sousTitre={`Bonjour ${user.name.split(" ")[0]}`}>
      {!user.emailVerified && <BandeauVerification email={user.email} />}

      {/* Ordinateur : l'agenda à gauche (ce qui vient), le reste à droite (refonte du 18/12). */}
      <div className="grid gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-3">
          {proche && (
            <section aria-label="Prochain rendez-vous" className="rounded-carte bg-bloc p-5 text-sur-bloc shadow-carte">
              <p className="etiquette !text-sur-bloc/75">{quand(proche.evenement.debut)}</p>
              <Link href={`/evenements/${proche.evenement.slug}`} className="mt-1 block font-titre text-2xl leading-tight font-extrabold uppercase">
                {proche.evenement.titre}
              </Link>
              <p className="mt-1 text-sm text-sur-bloc/80">
                {proche.evenement.communaute.nom} · {proche.evenement.salle?.nom ?? "Institut français du Togo"}
              </p>
              <Link href="/mon-espace/passeport" className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-laterite px-5 font-bold text-white sm:w-auto">
                Afficher mon QR d&apos;entrée
              </Link>
            </section>
          )}

          {avisADonner.length > 0 && (
            <section aria-labelledby="titre-afaire" className="grid grid-cols-1 gap-2">
              <h2 id="titre-afaire" className="titre mt-2 text-xl">
                À <em>faire</em>
              </h2>
              {avisADonner.map(({ evenement: e }) => (
                <Link key={e.slug} href={`/evenements/${e.slug}/avis`} className="flex min-h-16 items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte">
                  <span className="min-w-0">
                    <b className="block">Donner mon avis</b>
                    <span className="block truncate text-sm text-encre-2">{e.titre} · {jourCourt(e.debut)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-lien">Noter →</span>
                </Link>
              ))}
            </section>
          )}

          <section aria-labelledby="titre-avenir" className="grid grid-cols-1 gap-2">
            <h2 id="titre-avenir" className="titre mt-2 text-xl">
              À <em>venir</em>
            </h2>
            {suivantes.length === 0 ? (
              <div className="rounded-carte bg-surface p-5 shadow-carte">
                <p className="text-sm text-encre-2">{proche ? "Pas d'autre inscription pour l'instant." : "Tu n'es inscrit·e à aucun événement pour l'instant."}</p>
                <Link href="/agenda" className="mt-3 inline-flex min-h-11 items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
                  Voir l&apos;agenda
                </Link>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-2">
                {suivantes.map(({ statut, evenement: e }) => (
                  <li key={e.slug}>
                    <Link href={`/evenements/${e.slug}`} className="grid gap-1 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
                      <span className="flex items-center justify-between gap-2">
                        <span className="etiquette">{quand(e.debut)}</span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statut === "inscrit" ? "bg-ift text-white" : "bg-alerte-doux"}`}>
                          {statut === "inscrit" ? "Inscrit·e" : "Liste d'attente"}
                        </span>
                      </span>
                      <b className="font-titre text-lg leading-tight font-bold uppercase">{e.titre}</b>
                      <span className="text-sm text-encre-2">{e.communaute.nom} · {e.salle?.nom ?? "IFT"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="grid content-start gap-3">
          <Link href="/mon-espace/passeport" className="flex min-h-16 items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
            <span>
              <b className="block">Mon passeport</b>
              <span className="text-sm text-encre-2">QR d&apos;entrée, valable pour tous les événements</span>
            </span>
            <span aria-hidden className="text-lien">→</span>
          </Link>
          <section id="mes-communautes" aria-labelledby="titre-communautes" className="grid scroll-mt-6 gap-2">
            <h2 id="titre-communautes" className="titre mt-2 text-xl">Mes <em>communautés</em></h2>
            {communautesAdherentes.length === 0 ? <div className="rounded-carte bg-surface p-4 shadow-carte"><p className="text-sm text-encre-2">Tu n’as pas encore rejoint de communauté.</p><Link href="/communautes" className="mt-2 inline-flex min-h-11 items-center font-bold text-lien">Découvrir les communautés →</Link></div> : <ul className="grid gap-2">
              {communautesAdherentes.map(m => <li key={m.communauteId} className="flex flex-wrap items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte">
                <div>
                  {m.communaute.statut === "validee" ? <Link href={`/communautes/${m.communaute.slug}`} className="font-bold text-lien">{m.communaute.nom}</Link> : <b>{m.communaute.nom}</b>}
                  <p className="text-sm text-encre-2">{{ membre: "Membre", en_attente: "Demande en attente", refusee: "Demande refusée" }[m.statut]}</p>
                </div>
                {m.statut !== "refusee" && <details className="text-sm">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-encre-2 px-4 font-bold">{m.statut === "membre" ? "Quitter la communauté" : "Annuler ma demande"}</summary>
                  <form action={quitterCommunaute} className="mt-2">
                    <input type="hidden" name="communauteId" value={m.communauteId} />
                    <BoutonAttente className="min-h-11 rounded-full bg-danger px-4 font-bold text-white">{m.statut === "membre" ? "Oui, quitter" : "Oui, annuler"}</BoutonAttente>
                  </form>
                </details>}
              </li>)}
            </ul>}
          </section>
          {attestations.some((a) => a.code) && (
            <section aria-labelledby="titre-attestations" className="grid grid-cols-1 gap-2">
              <h2 id="titre-attestations" className="titre mt-2 text-xl">
                Mes <em>attestations</em>
              </h2>
              {attestations
                .filter((a) => a.code)
                .map((a) => (
                  <div key={a.code} className="flex items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte">
                    <span className="min-w-0">
                      <b className="block truncate">{a.evenement.titre}</b>
                      <span className="text-sm text-encre-2">{jourCourt(a.evenement.debut)} · code {a.code}</span>
                    </span>
                    <a href={`/attestations/${a.code}/pdf`} className="inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] border-trait px-4 text-sm font-bold">
                      Télécharger le PDF
                    </a>
                  </div>
                ))}
            </section>
          )}

          <details className="mt-2 rounded-carte bg-surface p-4 shadow-carte">
            <summary className="min-h-11 cursor-pointer content-center font-bold">Mes badges de parcours</summary>
            <div className="mt-3">
              <Badges badges={await badgesDe(user.id, maintenant)} />
            </div>
          </details>
        </div>
      </div>
    </CoquilleEspace>
  );
}
