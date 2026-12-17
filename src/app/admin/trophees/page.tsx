import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { CATEGORIES, ORDRE_CATEGORIES } from "@/lib/trophees";
import { BoutonAction } from "../canaux/bouton";
import { avancerEdition, creerEdition } from "../../trophees/actions";

export const metadata: Metadata = { title: "Trophées · Admin" };

const STATUT: Record<string, string> = { preparation: "Préparation", vote_ouvert: "Vote ouvert", close: "Vote clos", publiee: "Lauréats publiés" };

// A-10 Trophées : édition, présélection calculée, vote, publication.
export default function PageAdminTrophees() {
  return (
    <>
      <p className="etiquette">Animation</p>
      <h1 className="titre mt-1 text-3xl">
        <em>Trophées</em> Tech
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-encre-2">
        La présélection (5 nominés au plus par catégorie) est calculée sur les événements terminés de l&apos;année : notes pondérées,
        participation, régularité. Ensuite, le vote est ouvert aux passeports qui ont au moins une présence.
      </p>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

function Etape({ id, etape, libelle, enCours, secondaire, enfant }: { id: string; etape: string; libelle: string; enCours: string; secondaire?: boolean; enfant?: React.ReactNode }) {
  return (
    <form action={avancerEdition} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="etape" value={etape} />
      {enfant}
      <BoutonAction libelle={libelle} enCours={enCours} secondaire={secondaire} />
    </form>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const annee = new Date(maintenantMs()).getUTCFullYear();
  const editions = await db.editionTrophees.findMany({
    orderBy: { annee: "desc" },
    include: { nomines: { orderBy: [{ categorie: "asc" }, { rang: "asc" }], include: { _count: { select: { votes: true } } } }, _count: { select: { votes: true } } },
  });
  const existe = editions.some((e) => e.annee === annee);

  return (
    <div className="mt-6 grid gap-6">
      {!existe && (
        <Carte className="flex flex-wrap items-center justify-between gap-3 p-5">
          <span>Aucune édition pour {annee}.</span>
          <form action={creerEdition}>
            <input type="hidden" name="annee" value={annee} />
            <BoutonAction libelle={`Préparer les Trophées ${annee}`} enCours="Calcul…" />
          </form>
        </Carte>
      )}
      {editions.map((e) => (
        <Carte key={e.id} className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <b className="font-titre text-2xl uppercase">Édition {e.annee}</b>
            <span className="etiquette">
              {STATUT[e.statut]} · {e._count.votes} vote{e._count.votes > 1 ? "s" : ""}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {e.statut === "preparation" && (
              <>
                <Etape id={e.id} etape="recalculer" libelle="Recalculer la présélection" enCours="Calcul…" secondaire />
                {e.nomines.length > 0 && (
                  <Etape
                    id={e.id}
                    etape="ouvrir"
                    libelle="Ouvrir le vote"
                    enCours="Ouverture…"
                    enfant={
                      <label className="grid gap-1">
                        <span className="libelle">Fin du vote (facultatif)</span>
                        <input type="date" name="voteFin" className="min-h-11 rounded-xl border-[1.5px] border-trait bg-surface px-3" />
                      </label>
                    }
                  />
                )}
              </>
            )}
            {e.statut === "vote_ouvert" && <Etape id={e.id} etape="clore" libelle="Clore le vote" enCours="Clôture…" />}
            {e.statut === "close" && (
              <>
                <Etape id={e.id} etape="publier" libelle="Publier les lauréats" enCours="Publication…" />
                <Etape id={e.id} etape="rouvrir" libelle="Rouvrir le vote" enCours="Réouverture…" secondaire />
              </>
            )}
            {e.statut !== "preparation" && (
              <Link href="/trophees" className="self-center text-sm font-bold text-lien">
                Voir la page publique →
              </Link>
            )}
          </div>

          {e.nomines.length === 0 ? (
            <p className="mt-4 text-sm text-encre-2">Pas encore assez d&apos;événements terminés avec des présences pour une présélection.</p>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {ORDRE_CATEGORIES.map((cat) => {
                const liste = e.nomines.filter((n) => n.categorie === cat);
                return (
                  <div key={cat}>
                    <h3 className="titre text-lg">{CATEGORIES[cat].nom}</h3>
                    {liste.length === 0 ? (
                      <p className="text-sm text-encre-2">Aucun nominé.</p>
                    ) : (
                      <ol className="mt-2 grid gap-1.5 text-sm">
                        {liste.map((n) => (
                          <li key={n.id} className="flex justify-between gap-3 border-t border-trait pt-1.5">
                            <span>
                              {n.rang}. {n.libelle}
                              <span className="block font-mono text-xs text-encre-2">{n.detail}</span>
                            </span>
                            {e.statut !== "preparation" && <span className="font-mono text-xs">{n._count.votes}</span>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Carte>
      ))}
    </div>
  );
}
