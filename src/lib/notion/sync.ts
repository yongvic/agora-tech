import "server-only";
import { createHash } from "node:crypto";
import { APIResponseError, Client, isFullPage } from "@notionhq/client";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { db } from "@/lib/db";
import { TABLES, type Proprietes, type TableNotion, type ValeurTexte } from "@/lib/notion/tables";

// Synchronisation Notion dans les deux sens (série 13).
// 1. Notion → portail : seuls les textes modifiables reviennent ; « le plus récent gagne », avec historique.
// 2. Portail → Notion : chaque ligne dont les propriétés ont changé est réécrite.
// La base Neon reste la source de vérité : une page créée à la main dans Notion est ignorée.

export const notionActif = Boolean(process.env.NOTION_TOKEN && process.env.NOTION_PAGE_ID);

// L'identifiant de la page partagée, à partir de son adresse ou de l'identifiant seul.
export function idPageParente(v = process.env.NOTION_PAGE_ID ?? "") {
  const brut = v.split("?")[0].replace(/-/g, "").match(/[0-9a-f]{32}$/i)?.[0];
  return brut ?? null;
}

export function origineSite() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

const empreinte = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

// Forme comparable d'un texte (ordre des étiquettes ignoré, vide = vide).
function normaliser(textes: Record<string, ValeurTexte>) {
  return Object.fromEntries(
    Object.entries(textes)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, Array.isArray(v) ? [...v].map((x) => x.trim()).sort() : (v ?? "").trim()]),
  );
}

type ProprieteLue = { type: string; rich_text?: { plain_text: string }[]; multi_select?: { name: string }[]; url?: string | null };
function lireTextes(table: TableNotion<{ id: string; updatedAt: Date }>, proprietes: Record<string, unknown>) {
  const textes: Record<string, ValeurTexte> = {};
  for (const [nom, { type }] of Object.entries(table.textes)) {
    const p = proprietes[nom] as ProprieteLue | undefined;
    if (!p || p.type !== type) textes[nom] = null;
    else if (type === "rich_text") textes[nom] = (p.rich_text ?? []).map((t) => t.plain_text).join("");
    else if (type === "multi_select") textes[nom] = (p.multi_select ?? []).map((o) => o.name);
    else textes[nom] = p.url ?? null;
  }
  return textes;
}

const VERROU_MS = 10 * 60_000;

// Prend le verrou (une seule synchro à la fois). Si une synchro tourne déjà, on lui demande un tour de plus.
async function prendreVerrou(maintenant: Date) {
  await db.syncNotion.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  const pris = await db.syncNotion.updateMany({
    where: { id: 1, OR: [{ enCoursDepuis: null }, { enCoursDepuis: { lt: new Date(maintenant.getTime() - VERROU_MS) } }] },
    data: { enCoursDepuis: maintenant, relancer: false },
  });
  if (pris.count === 0) await db.syncNotion.update({ where: { id: 1 }, data: { relancer: true } });
  return pris.count === 1;
}

export type ResultatSynchro = { creees: number; misesAJour: number; venuesDeNotion: number; refusees: number; erreurs: number } | { ignoree: string };

export async function synchroniser(): Promise<ResultatSynchro> {
  const pageParente = idPageParente();
  if (!process.env.NOTION_TOKEN || !pageParente) return { ignoree: "Notion n'est pas configuré." };
  if (!(await prendreVerrou(new Date()))) return { ignoree: "Une synchronisation est déjà en cours." };

  const total = { creees: 0, misesAJour: 0, venuesDeNotion: 0, refusees: 0, erreurs: 0 };
  let erreur: string | null = null;
  try {
    // Un tour, plus un tour par changement arrivé pendant la synchro (au plus 3).
    for (let tour = 0; tour < 3; tour++) {
      const notion = new Client({ auth: process.env.NOTION_TOKEN });
      const tags = new Set<string>();
      for (const table of TABLES) {
        const r = await synchroniserTable(notion, pageParente, table, tags);
        for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += r[k];
      }
      for (const tag of tags) revalidateTag(tag, { expire: 0 });
      // Lit et remet à zéro la demande de relance en une seule opération.
      const relance = await db.syncNotion.updateMany({ where: { id: 1, relancer: true }, data: { relancer: false } });
      if (relance.count === 0) break;
    }
  } catch (e) {
    erreur = e instanceof Error ? e.message : String(e);
  } finally {
    await db.syncNotion.update({
      where: { id: 1 },
      data: { enCoursDepuis: null, termineeLe: new Date(), resultat: JSON.stringify(total), erreur },
    });
  }
  if (erreur) throw new Error(erreur);
  return total;
}

// À appeler après une modification dans le portail : la synchro part sans faire attendre la personne.
export function synchroniserApres() {
  if (!notionActif) return;
  after(async () => {
    try {
      await synchroniser();
    } catch (e) {
      console.error("Synchronisation Notion :", e);
    }
  });
}

async function assurerBase(notion: Client, pageParente: string, table: TableNotion<{ id: string; updatedAt: Date }>) {
  const existante = await db.baseNotion.findUnique({ where: { table: table.table } });
  if (existante) return existante.dataSourceId;
  const base = await notion.databases.create({
    parent: { type: "page_id", page_id: pageParente },
    title: [{ type: "text", text: { content: table.titre } }],
    icon: { type: "emoji", emoji: table.icone as "👥" },
    initial_data_source: { properties: table.proprietes as never },
  });
  const dataSourceId = "data_sources" in base ? base.data_sources[0]?.id : undefined;
  if (!dataSourceId) throw new Error(`Notion n'a pas renvoyé la source de données de « ${table.titre} ».`);
  await db.baseNotion.create({ data: { table: table.table, databaseId: base.id, dataSourceId } });
  return dataSourceId;
}

async function synchroniserTable(
  notion: Client,
  pageParente: string,
  table: TableNotion<{ id: string; updatedAt: Date }>,
  tags: Set<string>,
) {
  const r = { creees: 0, misesAJour: 0, venuesDeNotion: 0, refusees: 0, erreurs: 0 };
  const origine = origineSite();
  const dataSourceId = await assurerBase(notion, pageParente, table);
  const liens = new Map((await db.lienNotion.findMany({ where: { table: table.table } })).map((l) => [l.notionPageId, l]));
  let lignes = await table.lignes(Date.now(), origine);
  const aReecrire = new Set<string>();

  // 1. Notion → portail.
  let curseur: string | undefined;
  let appliquee = false;
  do {
    const page = await notion.dataSources.query({ data_source_id: dataSourceId, start_cursor: curseur, page_size: 100 });
    for (const p of page.results) {
      if (!isFullPage(p)) continue;
      const lienPage = liens.get(p.id);
      if (!lienPage) continue;
      const ligne = lignes.find((l) => l.id === lienPage.ligneId);
      if (!ligne) continue;
      const editeLe = new Date(p.last_edited_time);
      const textesNotion = lireTextes(table, p.properties);
      const hNotion = empreinte(normaliser(textesNotion));
      if (hNotion === lienPage.empreinteTextes) {
        // Textes inchangés ; si la page a quand même été modifiée (champ en lecture seule), le portail la rétablit.
        if (editeLe > lienPage.notionEditeLe) aReecrire.add(ligne.id);
        continue;
      }
      const textesPortail = table.textesDe(ligne);
      const portailModifie = empreinte(normaliser(textesPortail)) !== lienPage.empreinteTextes;
      const donnees = table.valider(textesNotion);
      if (!donnees) {
        r.refusees++;
        aReecrire.add(ligne.id);
        continue;
      }
      // Modifié des deux côtés : le plus récent gagne.
      if (portailModifie && ligne.updatedAt > editeLe) {
        aReecrire.add(ligne.id);
        continue;
      }
      await table.ecrire(ligne.id, donnees);
      await db.historique.create({
        data: { table: table.table, ligneId: ligne.id, avant: textesPortail as object, apres: textesNotion as object, source: "notion" },
      });
      await db.lienNotion.update({ where: { id: lienPage.id }, data: { empreinteTextes: hNotion, notionEditeLe: editeLe, derniereSynchro: new Date() } });
      for (const t of table.tags(ligne)) tags.add(t);
      r.venuesDeNotion++;
      appliquee = true;
    }
    curseur = page.has_more ? (page.next_cursor ?? undefined) : undefined;
  } while (curseur);

  if (appliquee) lignes = await table.lignes(Date.now(), origine);
  const liensParLigne = new Map([...liens.values()].map((l) => [l.ligneId, l]));

  // 2. Portail → Notion.
  for (const ligne of lignes) {
    const proprietes = table.versNotion(ligne, Date.now(), origine) as Proprietes;
    const hPortail = empreinte(proprietes);
    const hTextes = empreinte(normaliser(table.textesDe(ligne)));
    const existant = liensParLigne.get(ligne.id);
    if (existant && existant.empreintePortail === hPortail && !aReecrire.has(ligne.id)) continue;
    try {
      let reponse: { id: string; last_edited_time: string } | null = null;
      if (existant) {
        try {
          const maj = await notion.pages.update({ page_id: existant.notionPageId, properties: proprietes as never });
          reponse = isFullPage(maj) ? maj : null;
        } catch (e) {
          // Page supprimée ou archivée à la main dans Notion : on la recrée.
          if (!(e instanceof APIResponseError) || (e.code !== "object_not_found" && e.code !== "validation_error")) throw e;
          await db.lienNotion.delete({ where: { id: existant.id } });
        }
      }
      if (reponse && existant) {
        await db.lienNotion.update({
          where: { id: existant.id },
          data: { empreintePortail: hPortail, empreinteTextes: hTextes, notionEditeLe: new Date(reponse.last_edited_time), derniereSynchro: new Date() },
        });
        r.misesAJour++;
        continue;
      }
      const cree = await notion.pages.create({ parent: { type: "data_source_id", data_source_id: dataSourceId }, properties: proprietes as never });
      const editeLe = "last_edited_time" in cree ? new Date(cree.last_edited_time) : new Date();
      await db.lienNotion.create({
        data: { table: table.table, ligneId: ligne.id, notionPageId: cree.id, empreintePortail: hPortail, empreinteTextes: hTextes, notionEditeLe: editeLe },
      });
      r.creees++;
    } catch (e) {
      r.erreurs++;
      console.error(`Notion, ${table.table} ${ligne.id} :`, e);
    }
  }
  return r;
}
