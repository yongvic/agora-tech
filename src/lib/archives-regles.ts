// Règles de la page « Événements passés » (19/12) : notes, tri, pagination, avis marquants.
// Fonctions pures, sans base de données, pour être testées seules.

// Une moyenne ne s'affiche qu'à partir de ce nombre d'avis : une seule note de 5 ne fait pas un événement parfait.
export const SEUIL_NOTE = 3;
export const PAR_PAGE = 24;

export const TRIS = { recents: "Plus récents", notes: "Mieux notés", avis: "Plus d'avis" } as const;
export type Tri = keyof typeof TRIS;

export type ResumeNotes = { nb: number; moyenne: number | null };

export function resumeNotes(notes: number[]): ResumeNotes {
  const valides = notes.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  const nb = valides.length;
  if (nb < SEUIL_NOTE) return { nb, moyenne: null };
  return { nb, moyenne: Math.round((valides.reduce((a, b) => a + b, 0) / nb) * 10) / 10 };
}

// « 4,3 » : la virgule française.
export const noteEnTexte = (moyenne: number) => moyenne.toFixed(1).replace(".", ",");

// Phrase lue par les lecteurs d'écran à la place des étoiles.
export function noteEnMots({ nb, moyenne }: ResumeNotes) {
  if (nb === 0) return "Pas encore d'avis";
  const avis = `${nb} avis`;
  return moyenne === null ? avis : `Note ${noteEnTexte(moyenne)} sur 5, ${avis}`;
}

export function lireTri(v: unknown): Tri {
  return typeof v === "string" && Object.hasOwn(TRIS, v) ? (v as Tri) : "recents";
}

export function lirePage(v: unknown) {
  const n = typeof v === "string" && /^\d{1,4}$/.test(v) ? Number(v) : 1;
  return Math.max(1, n);
}

type Triable = { debut: Date; note: ResumeNotes };

// Mieux notés : les événements sans moyenne (moins de 3 avis) passent après ceux qui en ont une.
export function trier<T extends Triable>(items: T[], tri: Tri): T[] {
  const recent = (a: T, b: T) => b.debut.getTime() - a.debut.getTime();
  return [...items].sort((a, b) => {
    if (tri === "notes") {
      const ma = a.note.moyenne ?? -1;
      const mb = b.note.moyenne ?? -1;
      return mb - ma || b.note.nb - a.note.nb || recent(a, b);
    }
    if (tri === "avis") return b.note.nb - a.note.nb || recent(a, b);
    return recent(a, b);
  });
}

export function paginer<T>(items: T[], page: number, parPage = PAR_PAGE) {
  const pages = Math.max(1, Math.ceil(items.length / parPage));
  const courante = Math.min(Math.max(1, page), pages);
  return { pages, page: courante, items: items.slice((courante - 1) * parPage, courante * parPage) };
}

export type AvisCandidat = { id: string; note: number; commentaire: string | null; evenementId: string; createdAt: Date };

// Avis mis en avant en tête de page : bien notés, avec un commentaire ni trop court ni trop long,
// un seul par événement, les plus récents d'abord.
export function avisMarquants<T extends AvisCandidat>(avis: T[], max = 3): T[] {
  const vus = new Set<string>();
  const retenus: T[] = [];
  for (const a of [...avis].sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime())) {
    const texte = a.commentaire?.trim() ?? "";
    if (a.note < 4 || texte.length < 40 || texte.length > 280 || vus.has(a.evenementId)) continue;
    vus.add(a.evenementId);
    retenus.push(a);
    if (retenus.length === max) break;
  }
  return retenus;
}
