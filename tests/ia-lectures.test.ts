import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { enregistrerEmargement, inscritsSansPresence } from "@/lib/emargement";
import { estUrlFichier } from "@/lib/fichiers-regles";
import { interpreterConvention } from "@/lib/ia/convention";
import { interpreterEmargement, motsDuNom, rapprocher } from "@/lib/ia/emargement";
import { creerUser, deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

describe("feuille d'émargement", () => {
  const inscrits = [
    { userId: "a", nom: "Kossi Amégah", email: "kossi@exemple.org", telephone: "+228 90 11 22 33" },
    { userId: "b", nom: "Afi Mensah", email: "afi@exemple.org", telephone: null },
    { userId: "c", nom: "Afi Lawson", email: "lawson@exemple.org", telephone: null },
  ];

  it("normalise les noms (accents, casse, ordre)", () => {
    expect(motsDuNom("Kossi AMÉGAH")).toEqual(["kossi", "amegah"]);
  });

  it("rapproche par email, téléphone ou nom complet, jamais sur un prénom seul ambigu", () => {
    const r = rapprocher(
      [
        { nom: "AMEGAH Kossi" },
        { nom: "A. Mensah", telephone: "" , email: "afi@exemple.org" },
        { nom: "Afi" },
        { nom: "Personne Inconnue" },
      ],
      inscrits,
    );
    expect(r.map((x) => x.inscrit?.userId ?? null)).toEqual(["a", "b", null, null]);
    expect(r[0].certitude).toBe("nom");
    expect(r[1].certitude).toBe("forte");
  });

  it("reconnaît un téléphone écrit sans indicatif", () => {
    expect(rapprocher([{ nom: "K. A.", telephone: "90 11 22 33" }], inscrits)[0].inscrit?.userId).toBe("a");
  });

  it("ne rapproche jamais deux lignes du même compte", () => {
    const r = rapprocher([{ nom: "Kossi Amegah" }, { nom: "Kossi Amegah" }], inscrits);
    expect(r.filter((x) => x.inscrit).length).toBe(1);
  });

  it("lit une réponse de l'IA et écarte les lignes vides", () => {
    const r = interpreterEmargement('```json\n{"estEmargement":true,"lignes":[{"nom":"Afi Mensah"},{"nom":" "}]}\n```');
    expect(r?.lignes).toEqual([{ nom: "Afi Mensah" }]);
    expect(interpreterEmargement("pas du json")).toBeNull();
  });

  it("n'ajoute que des inscrits sans présence", async () => {
    const { evenement: ev, responsable } = await scenarioEvenement({ dansHeures: 30 });
    await deplacerEvenement(ev.id, -2);
    const evenement = await db.evenement.findUniqueOrThrow({ where: { id: ev.id } });
    const inscrit = await creerUser({ email: "inscrit@exemple.org" });
    const intrus = await creerUser({ email: "intrus@exemple.org" });
    await db.inscription.create({ data: { evenementId: evenement.id, userId: inscrit.id } });
    expect((await inscritsSansPresence(evenement.id)).map((i) => i.userId)).toEqual([inscrit.id]);
    expect(await enregistrerEmargement(evenement, responsable.id, [inscrit.id, intrus.id, inscrit.id])).toBe(1);
    expect(await enregistrerEmargement(evenement, responsable.id, [inscrit.id])).toBe(0);
    const p = await db.presence.findMany({ where: { evenementId: evenement.id } });
    expect(p).toHaveLength(1);
    expect(p[0].mode).toBe("manuel");
  });
});

describe("convention lue par l'IA", () => {
  it("garde les engagements et retire un indicateur sans cible", () => {
    const r = interpreterConvention(
      JSON.stringify({
        estConvention: true,
        objet: "Accueil des meetups",
        dateEffet: "2026-01-01",
        dateEcheance: "2026-12-31",
        engagements: [
          { partie: "communaute", description: "Organiser 4 meetups", indicateur: "nb_evenements", cible: 4 },
          { partie: "ift", description: "Prêter la salle", indicateur: "nb_evenements" },
        ],
      }),
    );
    expect(r?.engagements[0]).toMatchObject({ indicateur: "nb_evenements", cible: 4 });
    expect(r?.engagements[1]).toMatchObject({ indicateur: "" });
    expect(r?.dateEcheance).toBe("2026-12-31");
  });

  it("abandonne une date mal formée", () => {
    expect(interpreterConvention('{"estConvention":true,"dateEffet":"1er janvier"}')?.dateEffet).toBeUndefined();
  });
});

describe("adresses de fichiers", () => {
  it("n'accepte que nos dossiers et extensions", () => {
    expect(estUrlFichier("https://abc.public.blob.vercel-storage.com/logos/Xy_9.png", "logos", ["png"])).toBe(true);
    expect(estUrlFichier("https://abc.public.blob.vercel-storage.com/photos/Xy.png", "logos", ["png"])).toBe(false);
    expect(estUrlFichier("https://abc.private.blob.vercel-storage.com/conventions/Xy.pdf", "conventions", ["pdf"])).toBe(true);
    expect(estUrlFichier("https://abc.private.blob.vercel-storage.com/logos/Xy.png", "logos", ["png"])).toBe(false);
    expect(estUrlFichier("https://exemple.org/logos/Xy.png", "logos", ["png"])).toBe(false);
    expect(estUrlFichier("https://abc.public.blob.vercel-storage.com/logos/Xy.png?x=1", "logos", ["png"])).toBe(false);
  });
});
