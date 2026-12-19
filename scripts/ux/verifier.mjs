// Vérification de non-régression de l'interface (refonte UX, docs/refonte-ux/05-systeme-visuel.md).
// Contre la démo locale (npm run demo -- --ephemere, port 3110) : refait les captures dans captures/verif/ (ignoré
// par git), puis compare chaque écran à la référence captures/apres/rapport.json :
//   échec  : page en erreur, statut HTTP dégradé, violation axe (WCAG A/AA), nouveau débordement horizontal,
//            plus de cibles tactiles trop petites qu'avant ;
//   alerte : premier écran visuellement différent de plus de SEUIL_PIXELS (les données de démo bougent avec la date :
//            une alerte se regarde, elle ne bloque pas).
// Usage : node scripts/ux/verifier.mjs [--roles=…] [--appareils=…] [--filtre=…]   (mêmes options que captures.mjs)
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import sharp from "sharp";

const SEUIL_PIXELS = 0.06;
const REF = "docs/refonte-ux/captures/apres";
const VERIF = "docs/refonte-ux/captures/verif";
const HAUTEUR_PLI = { tel: 1480, grandtel: 1864, tabp: 1024, tabl: 768, ordi: 768, large: 900 };

if (!existsSync(`${REF}/rapport.json`)) throw new Error("Référence absente : lancer d'abord node scripts/ux/captures.mjs apres");
execFileSync(process.execPath, ["scripts/ux/captures.mjs", "verif", ...process.argv.slice(2)], { stdio: "inherit" });

const lire = (f) => JSON.parse(readFileSync(f, "utf8"));
const reference = new Map(lire(`${REF}/rapport.json`).map((e) => [e.nom, e]));
const fichierVerif = readdirSync(VERIF).find((f) => /^rapport(-partiel)?\.json$/.test(f));
const verif = lire(`${VERIF}/${fichierVerif}`);

// Part de pixels qui diffèrent nettement sur le premier écran (mêmes dimensions, niveaux de gris).
async function ecart(nom) {
  const app = nom.split("__")[3];
  const a = `${REF}/${nom}.webp`;
  const b = `${VERIF}/${nom}.webp`;
  if (!existsSync(a) || !existsSync(b)) return null;
  const pli = async (f) => {
    const img = sharp(f);
    const { width, height } = await img.metadata();
    return img.extract({ left: 0, top: 0, width, height: Math.min(height, HAUTEUR_PLI[app]) }).resize(320, 320, { fit: "fill" }).greyscale().raw().toBuffer();
  };
  const [x, y] = await Promise.all([pli(a), pli(b)]);
  let differents = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 24) differents++;
  return differents / x.length;
}

const echecs = [];
const alertes = [];
for (const e of verif) {
  const r = reference.get(e.nom);
  if (e.erreur) {
    echecs.push(`${e.nom} : page en erreur (${e.erreur.slice(0, 80)})`);
    continue;
  }
  if (e.axe?.length) echecs.push(`${e.nom} : axe ${e.axe.map((v) => `${v.id} ×${v.n}`).join(", ")}`);
  if (!r) {
    alertes.push(`${e.nom} : pas de référence (écran nouveau ?)`);
    continue;
  }
  if ((e.statut ?? 200) >= 400 && (r.statut ?? 200) < 400) echecs.push(`${e.nom} : statut ${e.statut} (référence ${r.statut})`);
  if (e.debordement && !r.debordement) echecs.push(`${e.nom} : débordement horizontal nouveau`);
  if (e.nbPetites > r.nbPetites) echecs.push(`${e.nom} : ${e.nbPetites} cibles trop petites (référence ${r.nbPetites})`);
  const d = await ecart(e.nom);
  if (d !== null && d > SEUIL_PIXELS) alertes.push(`${e.nom} : premier écran différent à ${(d * 100).toFixed(1)} %`);
}

console.log(`\n${verif.length} écrans vérifiés : ${echecs.length} échec(s), ${alertes.length} alerte(s).`);
for (const m of echecs) console.log(`ÉCHEC   ${m}`);
for (const m of alertes) console.log(`ALERTE  ${m}`);
process.exit(echecs.length ? 1 : 0);
