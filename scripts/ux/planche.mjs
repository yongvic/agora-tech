// Planche contact : plusieurs captures côte à côte avec leur nom, pour les regarder d'un coup d'œil.
// Usage : node scripts/ux/planche.mjs sortie.png largeur a.png b.png …
import sharp from "sharp";
const [sortie, l, ...fichiers] = process.argv.slice(2);
const L = Number(l);
const images = await Promise.all(fichiers.map(async (f) => {
  const buf = await sharp(f).resize({ width: L }).toBuffer();
  return { f, buf, h: (await sharp(buf).metadata()).height };
}));
const H = Math.max(...images.map((i) => i.h)) + 28;
const echap = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
await sharp({ create: { width: L * images.length + 8 * (images.length - 1), height: H, channels: 3, background: "#888" } })
  .composite(images.flatMap((im, i) => [
    { input: Buffer.from(`<svg width="${L}" height="28"><rect width="100%" height="100%" fill="#000"/><text x="6" y="19" font-size="13" font-family="Arial" fill="#ff0">${echap(im.f.split(/[\\/]/).pop().replace(/\.(png|webp)$/, ""))}</text></svg>`), left: i * (L + 8), top: 0 },
    { input: im.buf, left: i * (L + 8), top: 28 },
  ]))
  .png().toFile(sortie);
