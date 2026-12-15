import { describe, expect, it } from "vitest";
import { avancer, lireHeureWhatsapp, lireJourWhatsapp, memesTelephones, nomProche, type ContexteWhatsapp, type EtatWhatsapp, type ResultatWhatsapp } from "@/lib/whatsapp/conversation";

const maintenant = Date.parse("2026-12-15T12:00:00Z");

const ctx: ContexteWhatsapp = {
  maintenant,
  ambigu: false,
  gerant: {
    userId: "u1",
    prenom: "Awa",
    email: "awa@demo.test",
    communautes: [
      { id: "c1", nom: "GDG Lomé", themes: ["Mobile", "Cloud", "IA"] },
      { id: "c2", nom: "Femmes & Code Togo", themes: ["Web", "Design"] },
    ],
  },
  salles: [
    { id: "s1", nom: "Médiathèque", capacite: 40 },
    { id: "s2", nom: "Salle de spectacle", capacite: 200 },
  ],
  formats: ["Atelier", "Conférence", "Meetup"],
  themes: ["IA", "Web", "Mobile", "Data", "Design", "Cloud"],
};

function dire(etat: EtatWhatsapp | null, texte: string, c: ContexteWhatsapp = ctx) {
  return avancer(etat, texte, c);
}

const fiche = [
  "bonjour",
  "GDG Lomé",
  "awa@demo.test",
  "Atelier Git",
  "20/12/2026",
  "14h",
  "16h30",
  "1",
  "1",
  "ok",
  "Une après-midi pour revoir les bases de Git ensemble.",
  "25",
  "oui",
];

function jusqua(messages: string[], c: ContexteWhatsapp = ctx) {
  let etat: EtatWhatsapp | null = null;
  let dernier: ResultatWhatsapp = { etat: null, reponses: [] };
  for (const m of messages) {
    dernier = dire(etat, m, c);
    etat = dernier.etat;
  }
  return dernier;
}

describe("reconnaissance", () => {
  it("rapproche un numéro togolais avec ou sans indicatif", () => {
    expect(memesTelephones("+228 90 00 00 02", "22890000002")).toBe(true);
    expect(memesTelephones("90 00 00 02", "22890000003")).toBe(false);
    expect(memesTelephones("123", "22890000002")).toBe(false);
  });
  it("reconnaît le nom malgré les accents et une phrase autour", () => {
    expect(nomProche("GDG Lomé", "gdg lome")).toBe(true);
    expect(nomProche("GDG Lomé", "c'est GDG Lomé")).toBe(true);
    expect(nomProche("GDG Lomé", "GDG")).toBe(false);
  });
  it("lit un jour et une heure écrits comme on les dit", () => {
    expect(lireJourWhatsapp("20/12/2026", maintenant)).toBe("2026-12-20");
    expect(lireJourWhatsapp("31/02/2026", maintenant)).toBeNull();
    expect(lireJourWhatsapp("10/12/2026", maintenant)).toBe("2026-12-10");
    expect(lireHeureWhatsapp("14 h 30")).toBe("14:30");
    expect(lireHeureWhatsapp("9h")).toBe("09:00");
    expect(lireHeureWhatsapp("24h")).toBeNull();
  });
});

describe("demande de salle", () => {
  it("refuse un numéro qui n'est pas celui d'une gestionnaire", () => {
    const r = dire(null, "bonjour", { ...ctx, gerant: null });
    expect(r.etat).toBeNull();
    expect(r.reponses[0]).toMatch(/passeport/);
  });
  it("refuse un numéro partagé par plusieurs comptes", () => {
    const r = dire(null, "bonjour", { ...ctx, gerant: null, ambigu: true });
    expect(r.reponses[0]).toMatch(/plusieurs comptes/);
  });
  it("demande le nom, puis refuse un mauvais nom et un mauvais email", () => {
    const debut = dire(null, "je voudrais une salle");
    expect(debut.etat?.etape).toBe("nom");
    expect(debut.reponses.join(" ")).not.toMatch(/GDG|Femmes/);
    const nom = dire(debut.etat, "Data Lomé");
    expect(nom.etat?.etape).toBe("nom");
    const email = dire(dire(debut.etat, "GDG Lomé").etat, "kossi@demo.test");
    expect(email.etat?.etape).toBe("email");
    expect(email.reponses[0]).toMatch(/ne correspond pas/);
  });
  it("prépare la demande quand le nom, l'email et la fiche sont justes", () => {
    const r = jusqua(fiche);
    expect(r.creer).toEqual({
      userId: "u1",
      communauteId: "c1",
      salleId: "s1",
      debut: "2026-12-20T14:00",
      fin: "2026-12-20T16:30",
      titre: "Atelier Git",
      format: "Atelier",
      themes: ["Mobile", "Cloud", "IA"],
      description: "Une après-midi pour revoir les bases de Git ensemble.",
      capacite: 25,
    });
    expect(r.reponses).toEqual([]);
  });
  it("accepte le format sans accent et un autre jour si l'heure est trop proche", () => {
    const avant = jusqua([...fiche.slice(0, 4), "16/12/2026", "10h"]);
    expect(avant.etat?.etape).toBe("debut");
    expect(avant.reponses[0]).toMatch(/24 h/);
    const format = dire(
      { etape: "format", userId: "u1", depuis: maintenant, brouillon: { communauteId: "c1" } },
      "conference",
    );
    expect(format.etat?.brouillon.format).toBe("Conférence");
  });
  it("refuse une fin avant le début, une durée de plus de 14 h et trop de places", () => {
    const fin = jusqua([...fiche.slice(0, 6), "9h"]);
    expect(fin.etat?.etape).toBe("fin");
    const long = jusqua([...fiche.slice(0, 5), "8h", "23h"]);
    expect(long.reponses[0]).toMatch(/14 heures/);
    const places = jusqua([...fiche.slice(0, 11), "80"]);
    expect(places.etat?.etape).toBe("capacite");
    expect(places.reponses[0]).toMatch(/40/);
  });
  it("efface la conversation sur STOP et recommence la fiche sur NON", () => {
    const debut = dire(null, "bonjour");
    expect(dire(debut.etat, "STOP").etat).toBeNull();
    const recap = jusqua(fiche.slice(0, 12));
    expect(recap.etat?.etape).toBe("confirmation");
    const non = dire(recap.etat, "non");
    expect(non.etat?.etape).toBe("titre");
    expect(non.etat?.brouillon.communauteId).toBe("c1");
    expect(non.etat?.brouillon.titre).toBeUndefined();
  });
  it("fait expirer une conversation trop ancienne", () => {
    const vieux: EtatWhatsapp = { etape: "titre", userId: "u1", brouillon: { communauteId: "c1" }, depuis: maintenant - 3 * 3600_000 };
    const r = dire(vieux, "Atelier Git");
    expect(r.etat?.etape).toBe("nom");
    expect(r.reponses[0]).toMatch(/expiré/);
  });
  it("demande de préciser quand deux communautés correspondent", () => {
    const debut = dire(null, "bonjour", {
      ...ctx,
      gerant: {
        ...ctx.gerant!,
        communautes: [
          { id: "a", nom: "Data Lomé", themes: ["Data"] },
          { id: "b", nom: "Data Lomé Nord", themes: ["Data"] },
        ],
      },
    });
    const r = dire(debut.etat, "Data Lomé Nord", {
      ...ctx,
      gerant: {
        ...ctx.gerant!,
        communautes: [
          { id: "a", nom: "Data Lomé", themes: ["Data"] },
          { id: "b", nom: "Data Lomé Nord", themes: ["Data"] },
        ],
      },
    });
    expect(r.etat?.etape).toBe("nom");
    expect(r.reponses[0]).toMatch(/nom complet/);
  });
});
