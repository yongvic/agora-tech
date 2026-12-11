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
import { TYPES_SOUTIEN, type TypeSoutien } from "@/lib/partenaires";
import { repondreProposition } from "../partenaire/actions";

export const metadata: Metadata = { title: "Ma communauté" };

const LIBELLE_STATUT_COMMUNAUTE = {
  validee: "Page publique en ligne",
  candidature: "Candidature en cours d'examen",
  refusee: "Candidature refusée",
  suspendue: "Suspendue par l'IFT : contacte l'IFT",
} as const;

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
  // Propositions de soutien des partenaires (l'IFT n'en est pas informé).
  const propositions = await db.propositionSoutien.findMany({
    where: { communauteId: { in: communautes.map((c) => c.id) } },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, type: true, message: true, statut: true, communaute: { select: { nom: true } }, partenaire: { select: { nom: true, secteur: true, user: { select: { name: true, email: true } } } } },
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
              <p className="etiquette">{LIBELLE_STATUT_COMMUNAUTE[c.statut]}</p>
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
      {propositions.length > 0 && (
        <Carte className="p-5">
          <h3 className="titre text-lg">
            Propositions de <em>soutien</em>
          </h3>
          <ul className="mt-3 grid gap-3">
            {propositions.map((x) => (
              <li key={x.id} className="rounded-xl border-[1.5px] border-trait p-3.5 text-sm">
                <b>{x.partenaire.nom}</b> <span className="text-encre-2">· {x.partenaire.secteur} · pour {x.communaute.nom}</span>
                <span className="etiquette block">{TYPES_SOUTIEN[x.type as TypeSoutien] ?? x.type}</span>
                <p className="mt-1.5 whitespace-pre-line">{x.message}</p>
                {x.statut === "envoyee" ? (
                  <div className="mt-3 flex gap-2">
                    <form action={repondreProposition}>
                      <input type="hidden" name="id" value={x.id} />
                      <input type="hidden" name="reponse" value="accepter" />
                      <button type="submit" className="min-h-10 rounded-full bg-laterite px-4 font-bold text-white">
                        Accepter et échanger nos emails
                      </button>
                    </form>
                    <form action={repondreProposition}>
                      <input type="hidden" name="id" value={x.id} />
                      <input type="hidden" name="reponse" value="decliner" />
                      <button type="submit" className="min-h-10 rounded-full border-[1.5px] border-trait px-4 font-bold">
                        Décliner
                      </button>
                    </form>
                  </div>
                ) : x.statut === "acceptee" ? (
                  <p className="mt-2 text-encre-2">
                    Acceptée · contact : {x.partenaire.user.name}, {x.partenaire.user.email}
                  </p>
                ) : (
                  <p className="mt-2 text-encre-2">Déclinée</p>
                )}
              </li>
            ))}
          </ul>
        </Carte>
      )}
    </CoquilleEspace>
  );
}
