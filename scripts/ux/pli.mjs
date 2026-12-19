// Découpe le premier écran (le pli) des captures pleine page.
import sharp from "sharp";
import { readdirSync } from "node:fs";
const [dossier, sortie, motif] = process.argv.slice(2);
const H = { tel: 740 * 2, grandtel: 932 * 2, tabp: 1024, tabl: 768, ordi: 768, large: 900 };
for (const f of readdirSync(dossier).filter((f) => /\.(png|webp)$/.test(f) && (!motif || f.includes(motif)))) {
  const app = f.replace(/\.(png|webp)$/, "").split("__")[3];
  const img = sharp(`${dossier}/${f}`);
  const m = await img.metadata();
  await img.extract({ left: 0, top: 0, width: m.width, height: Math.min(m.height, H[app]) }).resize({ width: app.includes("tel") ? 360 : 683 }).toFile(`${sortie}/${f}`);
}
