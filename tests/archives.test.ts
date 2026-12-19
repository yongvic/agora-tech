import { describe, expect, it } from "vitest";
import { avisMarquants, lirePage, lireTri, noteEnMots, paginer, resumeNotes, trier } from "@/lib/archives-regles";

const ev = (jour: string, notes: number[]) => ({ debut: new Date(`${jour}T18:00:00Z`), note: resumeNotes(notes) });

describe("notes des événements passés", () => {
  it("ne donne pas de moyenne en dessous de 3 avis", () => {
    expect(resumeNotes([5, 5])).toEqual({ nb: 2, moyenne: null });
    expect(resumeNotes([])).toEqual({ nb: 0, moyenne: null });
  });
  it("arrondit la moyenne au dixième à partir de 3 avis", () => {
    expect(resumeNotes([5, 4, 4])).toEqual({ nb: 3, moyenne: 4.3 });
  });
  it("ignore les notes hors de 1 à 5", () => {
    expect(resumeNotes([5, 0, 7, 4, 3])).toEqual({ nb: 3, moyenne: 4 });
  });
  it("dit la note en mots", () => {
    expect(noteEnMots(resumeNotes([]))).toBe("Pas encore d'avis");
    expect(noteEnMots(resumeNotes([5]))).toBe("1 avis");
    expect(noteEnMots(resumeNotes([5, 4, 4]))).toBe("Note 4,3 sur 5, 3 avis");
  });
});

describe("tri et pages", () => {
  const a = ev("2026-11-01", [3, 3, 3]);
  const b = ev("2026-12-01", [5, 5]);
  const c = ev("2026-10-01", [5, 4, 5, 5]);
  it("trie du plus récent au plus ancien par défaut", () => {
    expect(trier([a, b, c], "recents")).toEqual([b, a, c]);
  });
  it("met les mieux notés d'abord, ceux sans moyenne à la fin", () => {
    expect(trier([a, b, c], "notes")).toEqual([c, a, b]);
  });
  it("trie par nombre d'avis", () => {
    expect(trier([a, b, c], "avis")).toEqual([c, a, b]);
  });
  it("lit les paramètres de l'adresse sans se laisser piéger", () => {
    expect(lireTri("notes")).toBe("notes");
    expect(lireTri("toString")).toBe("recents");
    expect(lirePage("3")).toBe(3);
    expect(lirePage("-2")).toBe(1);
    expect(lirePage(["2"])).toBe(1);
  });
  it("ramène une page trop grande à la dernière", () => {
    const r = paginer([1, 2, 3, 4, 5], 9, 2);
    expect(r).toEqual({ pages: 3, page: 3, items: [5] });
  });
});

describe("avis marquants", () => {
  const long = "Un atelier très concret, on est repartis avec une application qui tourne.";
  const avis = (id: string, evenementId: string, note: number, commentaire: string | null, jour: string) => ({
    id,
    evenementId,
    note,
    commentaire,
    createdAt: new Date(`${jour}T10:00:00Z`),
  });
  it("garde les avis bien notés et commentés, un par événement, les plus récents d'abord", () => {
    const r = avisMarquants([
      avis("1", "e1", 5, long, "2026-12-01"),
      avis("2", "e1", 5, long, "2026-12-02"),
      avis("3", "e2", 3, long, "2026-12-03"),
      avis("4", "e3", 4, "Bien.", "2026-12-04"),
      avis("5", "e4", 4, long, "2026-11-01"),
      avis("6", "e5", 5, null, "2026-12-05"),
    ]);
    expect(r.map((a) => a.id)).toEqual(["2", "5"]);
  });
});
