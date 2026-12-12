import { beforeEach, describe, expect, it } from "vitest";
import { deposer, TAILLE_MAX_PIECES, traiterFile } from "@/lib/canaux/envoi";
import { estVisee, pertinence } from "@/lib/opportunites-cible";
import { viderBase } from "./aide";

describe("ciblage des opportunités", () => {
  const profil = { situation: "etudiant", communautes: new Set(["c1"]), themes: new Set(["IA"]) };
  it("sans cible : tout le monde est visé, mais rien n'est « pour toi » sans signal", () => {
    expect(estVisee({ themes: [], situations: [], communautesCiblees: [] }, profil)).toBe(true);
    expect(pertinence({ themes: ["Web"], situations: [], communautesCiblees: [] }, profil)).toBe(0);
  });
  it("une cible restreint le public", () => {
    expect(estVisee({ themes: [], situations: ["eleve"], communautesCiblees: [] }, profil)).toBe(false);
    expect(estVisee({ themes: [], situations: [], communautesCiblees: ["c2"] }, profil)).toBe(false);
    expect(estVisee({ themes: [], situations: ["etudiant"], communautesCiblees: [] }, { ...profil, situation: null })).toBe(false);
  });
  it("la communauté pèse plus que le profil, qui pèse plus qu'un thème", () => {
    expect(pertinence({ themes: [], situations: [], communautesCiblees: ["c1"] }, profil)).toBe(3);
    expect(pertinence({ themes: [], situations: ["etudiant"], communautesCiblees: [] }, profil)).toBe(2);
    expect(pertinence({ themes: ["IA"], situations: [], communautesCiblees: [] }, profil)).toBe(1);
  });
});

describe("pièces jointes dans la file d'envoi", () => {
  beforeEach(viderBase);
  const contenu = { sujet: "Rapport", titre: "Rapport", paragraphes: ["Bonjour"] };
  it("la pièce jointe est conservée et transmise à l'envoi", async () => {
    const piece = { nom: "rapport.pdf", type: "application/pdf", base64: Buffer.from("%PDF-1.7").toString("base64") };
    await deposer([{ cle: "rapport:1", destinataire: "dg@exemple.org", contenu, piecesJointes: [piece] }]);
    const recus: unknown[] = [];
    await traiterFile({ envoyer: async (m) => recus.push(m.piecesJointes) });
    expect(recus).toEqual([[piece]]);
  });
  it("une pièce trop lourde n'est pas stockée", async () => {
    const lourde = { nom: "x.pdf", type: "application/pdf", base64: "A".repeat(Math.ceil((TAILLE_MAX_PIECES / 3) * 4) + 8) };
    await deposer([{ cle: "rapport:2", destinataire: "dg@exemple.org", contenu, piecesJointes: [lourde] }]);
    const recus: unknown[] = [];
    await traiterFile({ envoyer: async (m) => recus.push(m.piecesJointes) });
    expect(recus).toEqual([null]);
  });
});
