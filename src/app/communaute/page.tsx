import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace, EtatVide } from "@/components/espace";
import { Carte, Monogramme } from "@/components/ui";
import { db } from "@/lib/db";
import { initiales, THEMES, type Reseaux } from "@/lib/communautes";
import { exigerRole } from "@/lib/session";
import { FormulaireVitrine } from "./formulaire-vitrine";
import { BadgeDemande } from "@/components/demandes";
import { jourCourt, numeroDemande } from "@/lib/evenements";

export const metadata: Metadata = { title: "Ma communauté" };

// R-01 / R-07 Espace responsable de communauté : sa vitrine.
export default function EspaceCommunaute() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const communautes = await db.communaute.findMany({
    where: { responsables: { some: { userId: user.id } } },
    orderBy: { nom: "asc" },
    select: { id: true, slug: true, nom: true, statut: true, description: true, themes: true, siteWeb: true, reseaux: true },
  });
  const demandes = await db.demandeSalle.findMany({
    where: { communauteId: { in: communautes.map((c) => c.id) } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, numero: true, titre: true, statut: true, debut: true, salle: { select: { nom: true } } },
  });

  return (
    <CoquilleEspace nom={user.name} role={role} titre={<>Ma <em>communauté</em></>}>
      {communautes.length === 0 && (
        <EtatVide etiquette="Aucune communauté rattachée">
          Ton compte n&apos;est lié à aucune communauté. Si tu es le contact d&apos;une candidature validée (même email et
          même téléphone que ton passeport), l&apos;IFT confirme le lien depuis son espace.
        </EtatVide>
      )}
      {communautes.some((c) => c.statut === "validee") && (
        <Carte className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="titre text-lg">
              Demandes de <em>salle</em>
            </h3>
            <Link href="/communaute/demandes/nouvelle" className="inline-flex min-h-11 items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
              Nouvelle demande
            </Link>
          </div>
          {demandes.length === 0 ? (
            <p className="mt-3 text-sm text-encre-2">Aucune demande pour l&apos;instant. Chaque événement commence par une réservation de salle.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {demandes.map((d) => (
                <li key={d.id}>
                  <Link href={`/communaute/demandes/${d.numero}`} className="grid gap-1 rounded-xl border-[1.5px] border-trait p-3 hover:border-laterite">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold">{numeroDemande(d.numero)}</span>
                      <BadgeDemande statut={d.statut} />
                    </span>
                    <b className="text-[15px] leading-tight">{d.titre}</b>
                    <span className="etiquette">{jourCourt(d.debut)} · {d.salle.nom}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Carte>
      )}
      {communautes.map((c) => (
        <Carte key={c.id} className="p-5">
          <div className="mb-5 flex items-center gap-3">
            <Monogramme texte={initiales(c.nom)} />
            <div className="min-w-0 flex-1">
              <h3 className="font-titre text-xl font-bold uppercase">{c.nom}</h3>
              <p className="etiquette">{c.statut === "validee" ? "Page publique en ligne" : `Statut : ${c.statut}`}</p>
            </div>
            {c.statut === "validee" && (
              <Link href={`/communautes/${c.slug}`} className="shrink-0 text-sm font-bold text-lien">
                Voir la page →
              </Link>
            )}
          </div>
          <FormulaireVitrine
            c={{ ...c, reseaux: (c.reseaux ?? {}) as Record<string, string> satisfies Reseaux }}
            themes={THEMES}
          />
        </Carte>
      ))}
      <EtatVide etiquette="Bientôt">Le check-in et l&apos;après-événement arrivent aux étapes 4 et 5.</EtatVide>
    </CoquilleEspace>
  );
}
