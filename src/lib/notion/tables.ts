import "server-only";
import { z } from "zod";
import { schemaVitrine, THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { statutAffiche, LIBELLE_STATUT_CONVENTION, INDICATEURS, estIndicateur } from "@/lib/conventions";

// Correspondance des 4 tables avec Notion (série 13).
// Seuls les champs « textes » listés dans `textes` peuvent revenir de Notion vers le portail ;
// tout le reste est en lecture seule dans Notion et réécrit par le portail.
// Aucune donnée personnelle de participant : seulement des totaux.

export type ValeurTexte = string | string[] | null;
export type Proprietes = Record<string, unknown>;

type ConfigPropriete =
  | { title: object }
  | { rich_text: object }
  | { number: { format?: "number" } }
  | { select: { options?: { name: string }[] } }
  | { multi_select: { options?: { name: string }[] } }
  | { date: object }
  | { url: object }
  | { checkbox: object };

export type TableNotion<L extends { id: string; updatedAt: Date }> = {
  table: "communaute" | "evenement" | "salle" | "convention";
  titre: string;
  icone: string;
  proprietes: Record<string, ConfigPropriete>;
  // Champs modifiables depuis Notion : nom de la propriété Notion → champ du portail.
  textes: Record<string, { champ: string; type: "rich_text" | "multi_select" | "url" }>;
  lignes: (maintenant: number, origine: string) => Promise<L[]>;
  versNotion: (ligne: L, maintenant: number, origine: string) => Proprietes;
  textesDe: (ligne: L) => Record<string, ValeurTexte>;
  // Contrôle des textes venus de Notion : renvoie les données à écrire, ou null si invalides.
  valider: (valeurs: Record<string, ValeurTexte>) => Record<string, unknown> | null;
  ecrire: (id: string, data: Record<string, unknown>) => Promise<unknown>;
  tags: (ligne: L) => string[];
};

// ─── Aides de format Notion ─────────────────────────────────────────────────
// Un bloc de texte Notion est limité à 2 000 caractères : on découpe.
export function texte(v: string | null | undefined) {
  const s = v ?? "";
  const morceaux: { type: "text"; text: { content: string } }[] = [];
  for (let i = 0; i < s.length && morceaux.length < 100; i += 2000) morceaux.push({ type: "text", text: { content: s.slice(i, i + 2000) } });
  return morceaux;
}
const titre = (v: string) => ({ title: texte(v) });
const riche = (v: string | null | undefined) => ({ rich_text: texte(v) });
const nombre = (v: number | null) => ({ number: v });
const choix = (v: string | null) => ({ select: v ? { name: v.replace(/,/g, " ") } : null });
const choixMultiples = (v: string[]) => ({ multi_select: v.map((name) => ({ name: name.replace(/,/g, " ") })) });
const lien = (v: string | null | undefined) => ({ url: v || null });
const date = (debut: Date | null, fin?: Date | null) => ({ date: debut ? { start: debut.toISOString(), end: fin ? fin.toISOString() : null } : null });
const jour = (d: Date | null) => ({ date: d ? { start: d.toISOString().slice(0, 10) } : null });

const LIBELLE_STATUT_COMMUNAUTE: Record<string, string> = { candidature: "Candidature", validee: "Validée", refusee: "Refusée", suspendue: "Suspendue" };
const LIBELLE_STATUT_EVENEMENT: Record<string, string> = { publie: "Publié", annule: "Annulé" };

// ─── Communautés ────────────────────────────────────────────────────────────
const schemaTextesCommunaute = schemaVitrine.pick({ description: true, themes: true, siteWeb: true });

type LigneCommunaute = Awaited<ReturnType<typeof lignesCommunautes>>[number];
async function lignesCommunautes() {
  return db.communaute.findMany({
    select: { id: true, slug: true, nom: true, description: true, themes: true, siteWeb: true, statut: true, candidatureLe: true, updatedAt: true, _count: { select: { evenements: { where: { statut: "publie" } } } } },
  });
}

const communautes: TableNotion<LigneCommunaute> = {
  table: "communaute",
  titre: "Communautés",
  icone: "👥",
  proprietes: {
    Nom: { title: {} },
    Statut: { select: { options: Object.values(LIBELLE_STATUT_COMMUNAUTE).map((name) => ({ name })) } },
    Thèmes: { multi_select: { options: THEMES.map((name) => ({ name })) } },
    Description: { rich_text: {} },
    "Site web": { url: {} },
    "Événements publiés": { number: { format: "number" } },
    "Candidature le": { date: {} },
    "Page publique": { url: {} },
  },
  textes: { Description: { champ: "description", type: "rich_text" }, Thèmes: { champ: "themes", type: "multi_select" }, "Site web": { champ: "siteWeb", type: "url" } },
  lignes: lignesCommunautes,
  versNotion: (c, _m, origine) => ({
    Nom: titre(c.nom),
    Statut: choix(LIBELLE_STATUT_COMMUNAUTE[c.statut]),
    Thèmes: choixMultiples(c.themes),
    Description: riche(c.description),
    "Site web": lien(c.siteWeb),
    "Événements publiés": nombre(c._count.evenements),
    "Candidature le": jour(c.candidatureLe),
    "Page publique": lien(c.statut === "validee" ? `${origine}/communautes/${c.slug}` : null),
  }),
  textesDe: (c) => ({ Description: c.description, Thèmes: c.themes, "Site web": c.siteWeb }),
  valider: (v) => {
    const r = schemaTextesCommunaute.safeParse({ description: v.Description ?? "", themes: v.Thèmes ?? [], siteWeb: v["Site web"] ?? "" });
    return r.success ? { description: r.data.description, themes: r.data.themes, siteWeb: r.data.siteWeb ?? null } : null;
  },
  ecrire: (id, data) => db.communaute.update({ where: { id }, data }),
  tags: (c) => ["communautes", `communaute:${c.slug}`],
};

// ─── Événements (totaux seulement, jamais de noms) ─────────────────────────
type LigneEvenement = Awaited<ReturnType<typeof lignesEvenements>>[number];
async function lignesEvenements() {
  return db.evenement.findMany({
    select: {
      id: true,
      slug: true,
      titre: true,
      description: true,
      format: true,
      themes: true,
      debut: true,
      fin: true,
      capacite: true,
      statut: true,
      updatedAt: true,
      communaute: { select: { nom: true, slug: true } },
      salle: { select: { nom: true } },
      bilan: { select: { pointsForts: true, difficultes: true, besoins: true } },
      compteRendu: { select: { contenu: true, publie: true } },
      avis: { where: { masque: false }, select: { note: true } },
      _count: { select: { inscriptions: { where: { statut: "inscrit" } }, presences: true } },
    },
  });
}

const evenements: TableNotion<LigneEvenement> = {
  table: "evenement",
  titre: "Événements",
  icone: "📅",
  proprietes: {
    Titre: { title: {} },
    Communauté: { rich_text: {} },
    Statut: { select: { options: Object.values(LIBELLE_STATUT_EVENEMENT).map((name) => ({ name })) } },
    Date: { date: {} },
    Salle: { rich_text: {} },
    Format: { select: {} },
    Thèmes: { multi_select: { options: THEMES.map((name) => ({ name })) } },
    Description: { rich_text: {} },
    Capacité: { number: { format: "number" } },
    Inscrits: { number: { format: "number" } },
    Présents: { number: { format: "number" } },
    "Note moyenne": { number: { format: "number" } },
    Avis: { number: { format: "number" } },
    Bilan: { rich_text: {} },
    "Compte rendu": { rich_text: {} },
    "Compte rendu publié": { checkbox: {} },
    "Page publique": { url: {} },
  },
  textes: { Description: { champ: "description", type: "rich_text" } },
  lignes: lignesEvenements,
  versNotion: (e, _m, origine) => {
    const somme = e.avis.reduce((s, a) => s + a.note, 0);
    const bilan = e.bilan
      ? [e.bilan.pointsForts && `Points forts : ${e.bilan.pointsForts}`, e.bilan.difficultes && `Difficultés : ${e.bilan.difficultes}`, e.bilan.besoins && `Besoins : ${e.bilan.besoins}`]
          .filter(Boolean)
          .join("\n\n")
      : "";
    return {
      Titre: titre(e.titre),
      Communauté: riche(e.communaute.nom),
      Statut: choix(LIBELLE_STATUT_EVENEMENT[e.statut]),
      Date: date(e.debut, e.fin),
      Salle: riche(e.salle?.nom ?? ""),
      Format: choix(e.format),
      Thèmes: choixMultiples(e.themes),
      Description: riche(e.description),
      Capacité: nombre(e.capacite),
      Inscrits: nombre(e._count.inscriptions),
      Présents: nombre(e._count.presences),
      "Note moyenne": nombre(e.avis.length ? Math.round((somme / e.avis.length) * 10) / 10 : null),
      Avis: nombre(e.avis.length),
      Bilan: riche(bilan),
      "Compte rendu": riche(e.compteRendu?.contenu ?? ""),
      "Compte rendu publié": { checkbox: Boolean(e.compteRendu?.publie) },
      "Page publique": lien(`${origine}/evenements/${e.slug}`),
    };
  },
  textesDe: (e) => ({ Description: e.description }),
  valider: (v) => {
    const r = z.string().trim().min(40).max(3000).safeParse(v.Description ?? "");
    return r.success ? { description: r.data } : null;
  },
  ecrire: (id, data) => db.evenement.update({ where: { id }, data }),
  tags: (e) => ["evenements", `evenement:${e.slug}`, `communaute:${e.communaute.slug}`],
};

// ─── Salles ─────────────────────────────────────────────────────────────────
type LigneSalle = Awaited<ReturnType<typeof lignesSalles>>[number];
async function lignesSalles() {
  return db.salle.findMany({ select: { id: true, nom: true, capacite: true, equipements: true, description: true, active: true, updatedAt: true } });
}

const salles: TableNotion<LigneSalle> = {
  table: "salle",
  titre: "Salles",
  icone: "🏛️",
  proprietes: {
    Nom: { title: {} },
    Capacité: { number: { format: "number" } },
    Équipements: { multi_select: {} },
    Description: { rich_text: {} },
    Active: { checkbox: {} },
  },
  textes: { Équipements: { champ: "equipements", type: "multi_select" }, Description: { champ: "description", type: "rich_text" } },
  lignes: lignesSalles,
  versNotion: (s) => ({
    Nom: titre(s.nom),
    Capacité: nombre(s.capacite),
    Équipements: choixMultiples(s.equipements),
    Description: riche(s.description),
    Active: { checkbox: s.active },
  }),
  textesDe: (s) => ({ Équipements: s.equipements, Description: s.description }),
  valider: (v) => {
    const r = z
      .object({ equipements: z.array(z.string().trim().min(1).max(60)).max(30), description: z.string().trim().max(1000) })
      .safeParse({ equipements: v.Équipements ?? [], description: v.Description ?? "" });
    return r.success ? { equipements: r.data.equipements, description: r.data.description || null } : null;
  },
  ecrire: (id, data) => db.salle.update({ where: { id }, data }),
  tags: () => [],
};

// ─── Conventions (avec engagements) ─────────────────────────────────────────
type LigneConvention = Awaited<ReturnType<typeof lignesConventions>>[number];
async function lignesConventions() {
  return db.convention.findMany({
    select: {
      id: true,
      numero: true,
      objet: true,
      notes: true,
      statut: true,
      dateSignature: true,
      dateEffet: true,
      dateEcheance: true,
      updatedAt: true,
      communaute: { select: { nom: true } },
      engagements: { orderBy: { ordre: "asc" }, select: { partie: true, description: true, indicateur: true, cible: true } },
    },
  });
}

const conventions: TableNotion<LigneConvention> = {
  table: "convention",
  titre: "Conventions",
  icone: "📝",
  proprietes: {
    Convention: { title: {} },
    Communauté: { rich_text: {} },
    Objet: { rich_text: {} },
    Statut: { select: { options: Object.values(LIBELLE_STATUT_CONVENTION).map((name) => ({ name })) } },
    "Signée le": { date: {} },
    "Prend effet le": { date: {} },
    Échéance: { date: {} },
    Engagements: { rich_text: {} },
    Notes: { rich_text: {} },
  },
  textes: { Objet: { champ: "objet", type: "rich_text" }, Notes: { champ: "notes", type: "rich_text" } },
  lignes: lignesConventions,
  versNotion: (c, maintenant) => ({
    Convention: titre(`C-${String(c.numero).padStart(3, "0")} · ${c.communaute.nom}`),
    Communauté: riche(c.communaute.nom),
    Objet: riche(c.objet),
    Statut: choix(LIBELLE_STATUT_CONVENTION[statutAffiche(c, maintenant)]),
    "Signée le": jour(c.dateSignature),
    "Prend effet le": jour(c.dateEffet),
    Échéance: jour(c.dateEcheance),
    Engagements: riche(
      c.engagements
        .map(
          (e) =>
            `• ${e.partie === "ift" ? "IFT" : "Communauté"} : ${e.description}` +
            (estIndicateur(e.indicateur) && e.cible !== null ? ` (cible : ${e.cible} ${INDICATEURS[e.indicateur].toLowerCase()})` : ""),
        )
        .join("\n"),
    ),
    Notes: riche(c.notes),
  }),
  textesDe: (c) => ({ Objet: c.objet, Notes: c.notes }),
  valider: (v) => {
    const r = z
      .object({ objet: z.string().trim().min(5).max(300), notes: z.string().trim().max(2000) })
      .safeParse({ objet: v.Objet ?? "", notes: v.Notes ?? "" });
    return r.success ? { objet: r.data.objet, notes: r.data.notes || null } : null;
  },
  ecrire: (id, data) => db.convention.update({ where: { id }, data }),
  tags: () => [],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TABLES: TableNotion<any>[] = [communautes, salles, evenements, conventions];
