import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Verrou du système visuel (refonte UX du 19/12, docs/refonte-ux/05-systeme-visuel.md).
// Cliquet : ces compteurs ne peuvent que baisser. Une nouvelle couleur ou taille codée en dur fait échouer le test ;
// si elle est voulue, elle devient un jeton dans src/app/globals.css, pas une valeur dans une classe.
// Quand un nettoyage fait baisser un compteur, baisser aussi le plafond ci-dessous.
const PLAFONDS = {
  couleursEnDur: 50, // bg-[#161519], text-[#11455F]… (relevé du 19/12)
  taillesDeTexteEnDur: 30, // text-[13px], text-[2.4rem]…
  couleursEnStyle: 9, // style={{ color: "#…" }}
};

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return nom === "generated" ? [] : fichiers(chemin);
    return /\.(tsx|ts|css)$/.test(nom) ? [chemin] : [];
  });
}

const sources = fichiers(join(process.cwd(), "src")).map((chemin) => ({ chemin, texte: readFileSync(chemin, "utf8") }));
const compter = (motif: RegExp, filtre = (c: string) => c.endsWith(".tsx")) =>
  sources.filter((s) => filtre(s.chemin)).reduce((n, s) => n + (s.texte.match(motif)?.length ?? 0), 0);
const ou = (motif: RegExp) =>
  sources.filter((s) => s.chemin.endsWith(".tsx") && motif.test(s.texte)).map((s) => s.chemin.replace(process.cwd(), ""));

describe("système visuel", () => {
  it("n'ajoute pas de couleur codée en dur dans les classes", () => {
    expect(compter(/\[#[0-9a-fA-F]{3,8}\]/g)).toBeLessThanOrEqual(PLAFONDS.couleursEnDur);
  });

  it("n'ajoute pas de taille de texte codée en dur", () => {
    expect(compter(/text-\[[0-9.]+(px|rem)\]/g)).toBeLessThanOrEqual(PLAFONDS.taillesDeTexteEnDur);
  });

  it("n'ajoute pas de couleur codée en dur dans un attribut style", () => {
    expect(compter(/style=\{\{[^}]*#[0-9a-fA-F]{3,6}/g)).toBeLessThanOrEqual(PLAFONDS.couleursEnStyle);
  });

  it("n'écrit aucun texte rouge (erreur, suppression) en 12 px (D9)", () => {
    expect(ou(/text-xs[^"`]*text-danger|text-danger[^"`]*text-xs/)).toEqual([]);
  });

  it("n'utilise jamais le tiret cadratin dans les textes", () => {
    expect(sources.filter((s) => s.texte.includes("\u2014")).map((s) => s.chemin.replace(process.cwd(), ""))).toEqual([]);
  });

  it("ne remet pas de mot de passe ni de fichier dans un brouillon d'appareil", () => {
    const brouillon = sources.find((s) => s.chemin.endsWith(join("components", "brouillon.tsx")));
    expect(brouillon?.texte).toMatch(/\["password", "file", "hidden"/);
  });
});
