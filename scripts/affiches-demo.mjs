// Dessine les affiches des événements de démonstration et les dépose dans l'espace Blob de la démo,
// sous des noms fixes (affiches/demo-<cle>.png) : les données de démo (donnees-demo.mjs) n'ont plus
// qu'à pointer vers ces adresses, à chaque remise à zéro, sans rien redéposer.
//
// Usage (jeton Blob de la DÉMO dans .env.local, jamais celui de la production) :
//   node scripts/affiches-demo.mjs            dessine et dépose, puis affiche l'adresse de l'espace
//   node scripts/affiches-demo.mjs --local    dessine seulement, dans le dossier donné par AFFICHES_SORTIE
//
// Les affiches ne portent pas de date : celles de la démo bougent chaque nuit (toujours « à venir »).
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import { AFFICHES_DEMO } from "./donnees-demo.mjs";

const racine = join(import.meta.dirname, "..");
const police = (f) => readFile(join(racine, "src/assets/polices", f));
const fonts = [
  { name: "Barlow Condensed", data: await police("BarlowCondensed-ExtraBold.ttf"), weight: 800, style: "normal" },
  { name: "Barlow Condensed", data: await police("BarlowCondensed-SemiBold.ttf"), weight: 600, style: "normal" },
  { name: "Barlow", data: await police("Barlow-Regular.ttf"), weight: 400, style: "normal" },
  { name: "Barlow", data: await police("Barlow-SemiBold.ttf"), weight: 600, style: "normal" },
];

// Une identité par communauté : fond, encre, accent et motif décoratif.
const STYLES = {
  "gdg-lome": { fond: "#11455F", encre: "#FFFFFF", accent: "#1E73BE", second: "#91DAFF", motif: "cercles" },
  "femmes-code-togo": { fond: "#11455F", encre: "#FFFFFF", accent: "#91DAFF", second: "#1E73BE", motif: "chevrons" },
  "data-lome": { fond: "#11455F", encre: "#FFFFFF", accent: "#EEEE22", second: "#91DAFF", motif: "barres" },
  "cyber-togo": { fond: "#11455F", encre: "#FFFFFF", accent: "#DD3333", second: "#91DAFF", motif: "grille" },
};

const absolu = (style) => h("div", { style: { position: "absolute", display: "flex", ...style } });

function motif(s, graine) {
  const formes = [];
  if (s.motif === "cercles") {
    formes.push(absolu({ right: -180, top: -160, width: 620, height: 620, borderRadius: 999, border: `46px solid ${s.accent}` }));
    formes.push(absolu({ right: 170, top: 330, width: 150, height: 150, borderRadius: 999, background: s.second }));
    formes.push(absolu({ left: -90, bottom: 260, width: 240, height: 240, borderRadius: 999, background: s.accent, opacity: 0.18 }));
  } else if (s.motif === "chevrons") {
    for (let i = 0; i < 4; i++)
      formes.push(absolu({ right: -120 + i * 70, top: 40 + i * 70, width: 360, height: 360, borderTop: `34px solid ${i % 2 ? s.second : s.accent}`, borderRight: `34px solid ${i % 2 ? s.second : s.accent}`, transform: "rotate(45deg)", opacity: 1 - i * 0.2 }));
  } else if (s.motif === "barres") {
    const hauteurs = [160, 260, 210, 380, 300, 470, 420];
    hauteurs.forEach((ht, i) => formes.push(absolu({ right: 70 + (6 - i) * 62, top: 560 - ht, width: 42, height: ht, background: i === 5 ? s.second : s.accent, opacity: 0.35 + i * 0.09, borderRadius: 6 })));
  } else {
    for (let l = 0; l < 7; l++)
      for (let c = 0; c < 7; c++)
        if ((l * 7 + c + graine) % 3 !== 0) formes.push(absolu({ right: 60 + c * 62, top: 70 + l * 62, width: 40, height: 40, background: (l + c + graine) % 5 === 0 ? s.second : s.accent, opacity: 0.15 + ((l * c + graine) % 4) * 0.2 }));
  }
  return formes;
}

function affiche(e, graine) {
  const s = STYLES[e.communauteSlug];
  const taille = e.titre.length > 34 ? 104 : e.titre.length > 22 ? 124 : 150;
  return h(
    "div",
    { style: { width: "100%", height: "100%", display: "flex", flexDirection: "column", background: s.fond, color: s.encre, fontFamily: "Barlow", position: "relative", overflow: "hidden" } },
    ...motif(s, graine),
    h(
      "div",
      { style: { display: "flex", flexDirection: "column", padding: "90px 80px 0", flexGrow: 1 } },
      h("div", { style: { display: "flex", alignItems: "center", gap: 20, fontFamily: "Barlow Condensed", fontWeight: 600, fontSize: 40, letterSpacing: 4, textTransform: "uppercase" } },
        h("div", { style: { display: "flex", background: "#FFFFFF", color: "#11455F", borderBottom: `6px solid ${s.accent}`, borderRadius: 16, padding: "10px 20px", letterSpacing: 0 } }, e.communauteNom.split(/\s+/).filter(m => /^[\p{L}\d]/u.test(m)).slice(0, 2).map(m => m[0]).join("")),
        e.communauteNom),
      h("div", { style: { display: "flex", marginTop: 24, fontFamily: "Barlow Condensed", fontWeight: 600, fontSize: 34, letterSpacing: 4, background: "#FFFFFF", color: "#11455F", padding: "6px 18px", borderLeft: `8px solid ${s.accent}`, alignSelf: "flex-start", textTransform: "uppercase" } }, e.format),
      h("div", { style: { display: "flex", flexGrow: 1 } }),
      h("div", { style: { display: "flex", fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: taille, lineHeight: 0.95, textTransform: "uppercase", maxWidth: 900 } }, e.titre),
      h("div", { style: { display: "flex", marginTop: 36, fontSize: 36, lineHeight: 1.35, maxWidth: 880, opacity: 0.88 } }, e.accroche),
    ),
    h(
      "div",
      { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-end", margin: "60px 80px 80px", paddingTop: 34, borderTop: `4px solid ${s.accent}` } },
      h(
        "div",
        { style: { display: "flex", flexDirection: "column" } },
        h("div", { style: { display: "flex", fontFamily: "Barlow Condensed", fontWeight: 800, fontSize: 64, color: "#91DAFF" } }, `${e.heure} H 00`),
        h("div", { style: { display: "flex", fontSize: 30, marginTop: 6 } }, "Institut français du Togo · Lomé"),
      ),
      h("div", { style: { display: "flex", fontFamily: "Barlow Condensed", fontWeight: 600, fontSize: 32, textAlign: "right", textTransform: "uppercase", letterSpacing: 2 } }, `Entrée libre · ${e.capacite} places`),
    ),
  );
}

const local = process.argv.includes("--local");
let put;
if (!local) {
  const env = await readFile(join(racine, ".env.local"), "utf8").catch(() => "");
  const jeton = /^BLOB_READ_WRITE_TOKEN="?([^"\r\n]+)"?/m.exec(env)?.[1];
  if (!jeton) throw new Error("Pas de BLOB_READ_WRITE_TOKEN dans .env.local (celui de la démo).");
  process.env.BLOB_READ_WRITE_TOKEN = jeton;
  ({ put } = await import("@vercel/blob"));
}
const sortie = process.env.AFFICHES_SORTIE;
if (local) await mkdir(sortie, { recursive: true });

let espace = null;
for (const [i, e] of AFFICHES_DEMO.entries()) {
  const png = Buffer.from(await new ImageResponse(affiche(e, i), { width: 1080, height: 1350, fonts }).arrayBuffer());
  if (local) {
    await writeFile(join(sortie, `demo-${e.cle}.png`), png);
  } else {
    const r = await put(`affiches/demo-${e.cle}.png`, png, { access: "public", contentType: "image/png", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 86400 });
    espace = new URL(r.url).origin;
  }
  console.log(`demo-${e.cle}.png (${Math.round(png.length / 1024)} Ko)`);
}
if (espace) console.log(`Espace : ${espace}  (à reporter dans ESPACE_AFFICHES_DEMO de donnees-demo.mjs)`);
