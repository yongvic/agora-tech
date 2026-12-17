import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte, MessageErreur } from "@/components/ui";
import { db } from "@/lib/db";
import { notionActif, synchroniser, VARIABLES_NOTION } from "@/lib/notion/sync";
import { exigerRole } from "@/lib/session";
import { BoutonSynchro } from "./bouton";

export const metadata: Metadata = { title: "Notion · Admin" };

const TITRES: Record<string, string> = { communaute: "Communautés", evenement: "Événements", salle: "Salles", convention: "Conventions" };
const moment = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lome" });

async function synchroniserMaintenant() {
  "use server";
  await exigerRole("admin_ift");
  try {
    await synchroniser();
  } catch {
    // L'erreur est enregistrée dans l'état de la synchro et affichée sur la page.
  }
  revalidatePath("/admin/notion");
}

export default function PageNotion() {
  return (
    <>
      <p className="etiquette">Écosystème</p>
      <h1 className="titre mt-1 text-3xl">
        Synchronisation <em>Notion</em>
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-encre-2">
        Le portail envoie dans Notion les communautés, événements (avec totaux), salles et conventions. Dans Notion, vous pouvez modifier
        les textes : ils reviennent ici une fois par jour, ou tout de suite avec le bouton. Aucune donnée personnelle de participant n&apos;y
        est envoyée.
      </p>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  if (!notionActif) {
    return (
      <Carte className="mt-6 p-5 text-sm">
        Notion n&apos;est pas encore configuré : il faut les variables <code className="font-mono">{VARIABLES_NOTION[0]}</code> et{" "}
        <code className="font-mono">{VARIABLES_NOTION[1]}</code>.
      </Carte>
    );
  }
  const [etat, bases, liens, historique] = await Promise.all([
    db.syncNotion.findUnique({ where: { id: 1 } }),
    db.baseNotion.findMany(),
    db.lienNotion.groupBy({ by: ["table"], _count: { _all: true } }),
    db.historique.findMany({ where: { source: "notion" }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const resultat = etat?.resultat ? (JSON.parse(etat.resultat) as Record<string, number>) : null;

  return (
    <>
      <Carte className="mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="etiquette">Dernière synchronisation</span>
          <b className="mt-1 block">{etat?.termineeLe ? moment.format(etat.termineeLe) : "Jamais"}</b>
          {etat?.enCoursDepuis && <span className="text-sm font-semibold text-laterite">En cours…</span>}
          {resultat && !etat?.erreur && (
            <span className="block font-mono text-xs text-encre-2">
              {resultat.creees} créée(s) · {resultat.misesAJour} mise(s) à jour · {resultat.venuesDeNotion} modification(s) reçue(s) de Notion
              {resultat.refusees ? ` · ${resultat.refusees} refusée(s)` : ""}
              {resultat.erreurs ? ` · ${resultat.erreurs} erreur(s)` : ""}
            </span>
          )}
        </div>
        <form action={synchroniserMaintenant}>
          <BoutonSynchro />
        </form>
      </Carte>
      {etat?.erreur && (
        <div className="mt-4">
          <MessageErreur>La dernière synchronisation a échoué : {etat.erreur}</MessageErreur>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(TITRES).map(([table, titre]) => {
          const base = bases.find((b) => b.table === table);
          const n = liens.find((l) => l.table === table)?._count._all ?? 0;
          return (
            <Carte key={table} className="p-4">
              <span className="etiquette">{titre}</span>
              <b className="mt-1 block font-titre text-3xl font-extrabold">{n}</b>
              <span className="text-sm text-encre-2">fiche{n > 1 ? "s" : ""} dans Notion</span>
              {base && (
                <a href={`https://www.notion.so/${base.databaseId.replace(/-/g, "")}`} target="_blank" rel="noreferrer" className="mt-2 block text-sm font-bold text-laterite">
                  Ouvrir dans Notion →
                </a>
              )}
            </Carte>
          );
        })}
      </div>

      <Carte className="mt-6 p-5">
        <h2 className="titre text-lg">Modifications reçues de Notion</h2>
        {historique.length === 0 ? (
          <p className="mt-2 text-sm text-encre-2">Aucune pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 grid gap-2 text-sm">
            {historique.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-2 border-t border-trait pt-2">
                <span>
                  {TITRES[h.table] ?? h.table} : {Object.keys(h.apres as object).filter((k) => JSON.stringify((h.avant as Record<string, unknown>)[k]) !== JSON.stringify((h.apres as Record<string, unknown>)[k])).join(", ")}
                </span>
                <span className="font-mono text-xs text-encre-2">{moment.format(h.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Carte>
    </>
  );
}
