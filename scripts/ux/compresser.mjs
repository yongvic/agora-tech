// Convertit les captures PNG d'un dossier en WebP (qualité 70) pour qu'elles tiennent dans le dépôt.
import sharp from "sharp";
import { readdirSync, unlinkSync } from "node:fs";
const dossier = process.argv[2];
for (const f of readdirSync(dossier).filter((f) => f.endsWith(".png"))) {
  const img = sharp(`${dossier}/${f}`);
  const { height = 0 } = await img.metadata();
  await (height > 16000 ? img.resize({ height: 16000 }) : img).webp({ quality: 70 }).toFile(`${dossier}/${f.replace(/\.png$/, ".webp")}`);
  unlinkSync(`${dossier}/${f}`);
}
