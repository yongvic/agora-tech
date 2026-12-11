// Fabrique les icônes du site à partir du symbole d'Agora Tech (src/lib/marque.ts) :
//   src/app/icon.svg       onglet du navigateur (symbole seul, fond transparent)
//   src/app/favicon.ico    anciens navigateurs (16, 32 et 48 px)
//   src/app/apple-icon.png écran d'accueil iPhone (180 px, fond bleu nuit)
//   public/icone.svg, public/icone-192.png, public/icone-512.png, public/icone-masquable.png  application installée
// Usage : node scripts/icones.mjs (à relancer seulement si le symbole change).
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";

const racine = join(import.meta.dirname, "..");
const source = await import("node:fs/promises").then((fs) => fs.readFile(join(racine, "src/lib/marque.ts"), "utf8"));
const d = /SYMBOLE = \{[^}]*d: "([^"]+)"/.exec(source)[1];
const ORANGE = "#FF3D00";
const NUIT = "#14213D";
// Symbole centré dans un carré (433 × 387 → 433 × 433), avec une marge en pourcentage du côté.
const carre = (marge, fond, arrondi = 0) => {
  const cote = 433 / (1 - 2 * marge);
  const x = (cote - 433) / 2;
  const y = (cote - 387) / 2;
  const f = fond ? `<rect width="${cote}" height="${cote}" rx="${cote * arrondi}" fill="${fond}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cote.toFixed(1)} ${cote.toFixed(1)}">${f}<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="${d}" fill="${ORANGE}"/></svg>`;
};
const png = async (svg, taille) => {
  const uri = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  const r = new ImageResponse(h("img", { src: uri, width: taille, height: taille }), { width: taille, height: taille });
  return Buffer.from(await r.arrayBuffer());
};

await writeFile(join(racine, "src/app/icon.svg"), carre(0.02));
await writeFile(join(racine, "public/icone.svg"), carre(0.18, NUIT, 0.22));
await writeFile(join(racine, "src/app/apple-icon.png"), await png(carre(0.16, NUIT), 180));
await writeFile(join(racine, "public/icone-192.png"), await png(carre(0.16, NUIT, 0.22), 192));
await writeFile(join(racine, "public/icone-512.png"), await png(carre(0.16, NUIT, 0.22), 512));
// Masquable : le système découpe un cercle ou une goutte, le symbole doit rester dans les 80 % du centre.
await writeFile(join(racine, "public/icone-masquable.png"), await png(carre(0.26, NUIT), 512));

// favicon.ico : conteneur ICO avec des images PNG (accepté par tous les navigateurs actuels).
const tailles = [16, 32, 48];
const images = await Promise.all(tailles.map((t) => png(carre(0.02), t)));
const entete = Buffer.alloc(6 + 16 * images.length);
entete.writeUInt16LE(0, 0);
entete.writeUInt16LE(1, 2);
entete.writeUInt16LE(images.length, 4);
let decalage = entete.length;
images.forEach((img, i) => {
  const o = 6 + 16 * i;
  entete.writeUInt8(tailles[i], o);
  entete.writeUInt8(tailles[i], o + 1);
  entete.writeUInt16LE(1, o + 4);
  entete.writeUInt16LE(32, o + 6);
  entete.writeUInt32LE(img.length, o + 8);
  entete.writeUInt32LE(decalage, o + 12);
  decalage += img.length;
});
await writeFile(join(racine, "src/app/favicon.ico"), Buffer.concat([entete, ...images]));
console.log("Icônes créées.");
