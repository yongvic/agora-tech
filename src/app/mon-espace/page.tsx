import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace, EtatVide } from "@/components/espace";
import { db } from "@/lib/db";
import { heure, jourCourt, maintenantMs, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { assurerAttestation, DELAI_AVIS_JOURS } from "@/lib/apres";
import { exigerRole } from "@/lib/session";
import { Badges } from "@/components/animation";
import { badgesDe } from "@/lib/animation";
import { BandeauVerification } from "./verification";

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

  return (
    <CoquilleEspace nom={user.name} role={role} titre={<>Mes <em>événements</em></>}>
      {!user.emailVerified && <BandeauVerification email={user.email} />}
      <Badges badges={await badgesDe(user.id, maintenantMs())} />
      {inscriptions.length === 0 ? (
        <EtatVide etiquette="Rien pour l'instant">
          Inscris-toi à un événement depuis{" "}
          <Link href="/agenda" className="font-bold text-lien">l&apos;agenda</Link> : il apparaîtra ici.
        </EtatVide>
      ) : (
        <ul className="grid gap-3">
          {inscriptions.map(({ statut, evenement: e }) => (
            <li key={e.slug}>
              <Link href={`/evenements/${e.slug}`} className="grid gap-1 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
                <span className="flex items-center justify-between gap-2">
                  <span className="etiquette">{jourCourt(e.debut)} · {heure(e.debut)}</span>
                  <span className={`rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase ${statut === "inscrit" ? "bg-ift text-white" : "bg-alerte-doux"}`}>
                    {statut === "inscrit" ? "Inscrit·e" : "Liste d'attente"}
                  </span>
                </span>
                <b className="font-titre text-lg font-bold uppercase">{e.titre}</b>
                <span className="text-sm text-encre-2">{e.communaute.nom} · {e.salle?.nom ?? "IFT"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {avisADonner.length > 0 && (
        <section aria-labelledby="titre-afaire" className="grid gap-2">
          <h3 id="titre-afaire" className="titre mt-2 text-lg">À <em>faire</em></h3>
          {avisADonner.map(({ evenement: e }) => (
            <Link key={e.slug} href={`/evenements/${e.slug}/avis`} className="flex items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte">
              <span>
                <b className="block">Donne ton avis</b>
                <span className="text-sm text-encre-2">{e.titre} · {jourCourt(e.debut)}</span>
              </span>
              <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-laterite-doux text-lien">→</span>
            </Link>
          ))}
        </section>
      )}
      {attestations.some((a) => a.code) && (
        <section aria-labelledby="titre-attestations" className="grid gap-2">
          <h3 id="titre-attestations" className="titre mt-2 text-lg">Mes <em>attestations</em></h3>
          {attestations
            .filter((a) => a.code)
            .map((a) => (
              <div key={a.code} className="flex items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte">
                <span className="min-w-0">
                  <b className="block truncate">{a.evenement.titre}</b>
                  <span className="etiquette">{jourCourt(a.evenement.debut)} · code {a.code}</span>
                </span>
                <a href={`/attestations/${a.code}/pdf`} className="shrink-0 rounded-full bg-laterite px-4 py-2 text-sm font-bold text-white">PDF</a>
              </div>
            ))}
        </section>
      )}
      <Link
        href="/mon-espace/passeport"
        className="flex items-center justify-between gap-3 rounded-carte bg-bloc p-5 text-sur-bloc shadow-carte"
      >
        <span>
          <span className="etiquette !text-sur-bloc/70">Mon passeport</span>
          <b className="block font-titre text-xl font-bold uppercase">Afficher mon QR d&apos;entrée</b>
        </span>
        <span aria-hidden className="grid h-11 w-11 place-items-center rounded-full bg-laterite text-white">→</span>
      </Link>
    </CoquilleEspace>
  );
}
