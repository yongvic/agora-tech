// Exporte les fichiers du logo dans marque/ (pour l'équipe, les supports imprimés, les réseaux) :
// logo pour fond sombre, logo pour fond clair, symbole seul. Source unique : src/lib/marque.ts.
// Usage : node scripts/marque.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const { logoSvg, SYMBOLE, COULEUR_MARQUE } = await import("../src/lib/marque.ts");
const dossier = join(import.meta.dirname, "..", "marque");
mkdirSync(dossier, { recursive: true });
writeFileSync(join(dossier, "logo-fond-sombre.svg"), logoSvg("#FFFFFF"));
writeFileSync(join(dossier, "logo-fond-clair.svg"), logoSvg("#111013"));
writeFileSync(join(dossier, "symbole.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="${SYMBOLE.largeur}" height="${SYMBOLE.hauteur}" viewBox="0 0 ${SYMBOLE.largeur} ${SYMBOLE.hauteur}" fill="none"><path d="${SYMBOLE.d}" fill="${COULEUR_MARQUE}"/></svg>`);
console.log("Fichiers du logo écrits dans marque/.");
