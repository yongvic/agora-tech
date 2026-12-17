import { estDemo } from "@/lib/demo";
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

// Même page Notion que l'IFT pour le portail et la démo (décision du 17/12). La démo a sa propre base de
// données, donc ses propres bases Notion, titrées « Démo · … » pour ne jamais les confondre avec les vraies.
const JETON = process.env.NOTION_TOKEN;
const PAGE = process.env.NOTION_PAGE_ID;
export const VARIABLES_NOTION = ["NOTION_TOKEN", "NOTION_PAGE_ID"];
export const notionActif = Boolean(JETON && PAGE);
const titreBase = (titre: string) => (estDemo ? `Démo · ${titre}` : titre);

// L'identifiant de la page partagée, à partir de son adresse ou de l'identifiant seul.
export function idPageParente(v = PAGE ?? "") {
  const brut = v.split("?")[0].replace(/-/g, "").match(/[0-9a-f]{32}$/i)?.[0];
  return brut ?? null;
}

export { origineSite } from "@/lib/site";
import { origineSite } from "@/lib/site";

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

// Valeur comparable d'une propriété, qu'elle vienne de notre envoi ou d'une page lue dans Notion.
type Morceau = { plain_text?: string; text?: { content: string } };
function comparable(p: unknown): unknown {
  const v = p as Record<string, unknown> & { type?: string };
  const morceaux = (m: unknown) => ((m as Morceau[]) ?? []).map((t) => t.plain_text ?? t.text?.content ?? "").join("").trim();
  // Notion garde les heures à la minute près.
  const instant = (s: unknown) => (typeof s === "string" ? (s.length === 10 ? s : new Date(Math.floor(new Date(s).getTime() / 60_000) * 60_000).toISOString()) : null);
  if ("title" in v) return morceaux(v.title);
  if ("rich_text" in v) return morceaux(v.rich_text);
  if ("number" in v) return v.number ?? null;
  if ("select" in v) return (v.select as { name?: string } | null)?.name ?? null;
  if ("multi_select" in v) return ((v.multi_select as { name: string }[]) ?? []).map((o) => o.name).sort();
  if ("date" in v) {
    const d = v.date as { start?: string; end?: string | null } | null;
    return d ? [instant(d.start), instant(d.end ?? null)] : null;
  }
  if ("url" in v) return v.url || null;
  if ("checkbox" in v) return Boolean(v.checkbox);
  return null;
}
const empreinteComparable = (proprietes: Record<string, unknown>, noms: string[]) =>
  empreinte(noms.map((n) => comparable(proprietes[n] ?? {})));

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
  if (!JETON || !pageParente) return { ignoree: "Notion n'est pas configuré." };
  if (!(await prendreVerrou(new Date()))) return { ignoree: "Une synchronisation est déjà en cours." };

  const total = { creees: 0, misesAJour: 0, venuesDeNotion: 0, refusees: 0, erreurs: 0 };
  let erreur: string | null = null;
  try {
    // Un tour, plus un tour par changement arrivé pendant la synchro (au plus 3).
    for (let tour = 0; tour < 3; tour++) {
      const notion = new Client({ auth: JETON });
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
// Une synchro relit les 4 tables : une rafale de modifications (validation groupée, plusieurs salles) n'en
// déclenche qu'une par minute. Une modification sautée part à la suivante, ou au cron quotidien.
const INTERVALLE_MIN_MS = 60_000;
export function synchroniserApres() {
  if (!notionActif) return;
  after(async () => {
    try {
      const etat = await db.syncNotion.findUnique({ where: { id: 1 }, select: { termineeLe: true } });
      if (etat?.termineeLe && Date.now() - etat.termineeLe.getTime() < INTERVALLE_MIN_MS) return;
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
    title: [{ type: "text", text: { content: titreBase(table.titre) } }],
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
  const noms = Object.keys(table.proprietes);
  // Empreinte de ce que Notion contient vraiment, page par page (pour rétablir un champ modifié à la main).
  const contenuNotion = new Map<string, string>();

  // 1. Notion → portail.
  let curseur: string | undefined;
  let appliquee = false;
  // Démonstration : les lignes de la veille (données remises à zéro chaque nuit) n'ont plus de lien.
  const orphelines: string[] = [];
  do {
    const page = await notion.dataSources.query({ data_source_id: dataSourceId, start_cursor: curseur, page_size: 100 });
    for (const p of page.results) {
      if (!isFullPage(p)) continue;
      contenuNotion.set(p.id, empreinteComparable(p.properties, noms));
      const lienPage = liens.get(p.id);
      if (!lienPage) {
        if (estDemo) orphelines.push(p.id);
        continue;
      }
      const ligne = lignes.find((l) => l.id === lienPage.ligneId);
      if (!ligne) continue;
      const editeLe = new Date(p.last_edited_time);
      const textesNotion = lireTextes(table, p.properties);
      const hNotion = empreinte(normaliser(textesNotion));
      // Textes inchangés : un éventuel champ en lecture seule modifié sera rétabli à l'étape 2.
      if (hNotion === lienPage.empreinteTextes) continue;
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

  // Démonstration seulement : les lignes orphelines vont à la corbeille de Notion (récupérables 30 jours).
  // Ne touche que les bases « Démo · … » (celles de cette base de données) ; sur le vrai portail, une page
  // ajoutée à la main dans Notion reste intacte.
  for (const id of orphelines) {
    try {
      await notion.pages.update({ page_id: id, in_trash: true });
    } catch (e) {
      console.error("Notion, ligne de démonstration périmée :", e);
    }
  }

  if (appliquee) lignes = await table.lignes(Date.now(), origine);
  const liensParLigne = new Map([...liens.values()].map((l) => [l.ligneId, l]));

  // 2. Portail → Notion.
  for (const ligne of lignes) {
    const proprietes = table.versNotion(ligne, Date.now(), origine) as Proprietes;
    const hPortail = empreinte(proprietes);
    const hTextes = empreinte(normaliser(table.textesDe(ligne)));
    const existant = liensParLigne.get(ligne.id);
    // Rien à envoyer si Notion contient déjà exactement ces valeurs.
    // Une page absente de la liste a été mise à la corbeille dans Notion : la mise à jour échouera et la recréera.
    const dejaAJour = existant && contenuNotion.get(existant.notionPageId) === empreinteComparable(proprietes, noms);
    if (dejaAJour && !aReecrire.has(ligne.id)) continue;
    try {
      let reponse: { id: string; last_edited_time: string } | null = null;
      if (existant) {
        try {
          const maj = await notion.pages.update({ page_id: existant.notionPageId, properties: proprietes as never });
          reponse = isFullPage(maj) ? maj : null;
        } catch (e) {
          // Page supprimée ou archivée à la main dans Notion : on la recrée.
          const pageSupprimee = e instanceof APIResponseError && (e.code === "object_not_found" || (e.code === "validation_error" && /archiv/i.test(e.message)));
          if (!pageSupprimee) throw e;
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
