import "server-only";
import { PDFDocument, rgb } from "pdf-lib";

export const encre = rgb(0x14 / 255, 0x21 / 255, 0x3d / 255);
export const laterite = rgb(0xc2 / 255, 0x41 / 255, 0x0c / 255);
export const gris = rgb(0x5b / 255, 0x64 / 255, 0x76 / 255);

// Les polices de base des PDF ne connaissent pas certaines lettres (éwé : ɖ ɛ ɔ ŋ ƒ ʋ ɣ...).
// On les remplace par la lettre latine la plus proche plutôt que de faire échouer l'attestation.
const EQUIVALENTS: Record<string, string> = { ɖ: "d", Ɖ: "D", ɛ: "e", Ɛ: "E", ɔ: "o", Ɔ: "O", ŋ: "n", Ŋ: "N", ƒ: "f", Ƒ: "F", ʋ: "v", Ʋ: "V", ɣ: "g", Ɣ: "G", " ": " ", " ": " " };
export type Police = Awaited<ReturnType<PDFDocument["embedFont"]>>;
export function pourPdf(texte: string, police: Police) {
  return [...texte]
    .map((c) => {
      const essai = EQUIVALENTS[c] ?? c;
      try {
        police.encodeText(essai);
        return essai;
      } catch {
        const base = essai.normalize("NFD").replace(/[̀-ͯ]/g, "");
        try {
          police.encodeText(base);
          return base;
        } catch {
          return "?";
        }
      }
    })
    .join("");
}
