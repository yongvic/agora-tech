import { afterEach, describe, expect, it, vi } from "vitest";
import { estUrlAffiche } from "@/lib/affiches-regles";
import { interpreterReponseIA } from "@/lib/ia/champs-affiche";
import { schemaDemande } from "@/lib/demandes";

// Affiches d'événements : seules nos adresses sont gardées, et la lecture par l'IA ne remplit
// jamais un champ avec une valeur douteuse (la personne relit de toute façon avant l'envoi).
const BONNE = "https://ab12cd34.public.blob.vercel-storage.com/affiches/Xy_9-kLm2.jpg";
const MAINTENANT = Date.parse("2026-12-11T10:00:00Z");

describe("adresse d'une affiche", () => {
  it("accepte une affiche de notre espace", () => {
    expect(estUrlAffiche(BONNE)).toBe(true);
    expect(estUrlAffiche("https://ab12cd34.public.blob.vercel-storage.com/affiches/abc-Def123.webp")).toBe(true);
  });
  it("refuse toute autre adresse", () => {
    for (const url of [
      "http://ab12cd34.public.blob.vercel-storage.com/affiches/a.jpg",
      "https://exemple.org/affiches/a.jpg",
      "https://ab12cd34.public.blob.vercel-storage.com.exemple.org/affiches/a.jpg",
      "https://ab12cd34.private.blob.vercel-storage.com/affiches/a.jpg",
      "https://ab12cd34.public.blob.vercel-storage.com/autres/a.jpg",
      "https://ab12cd34.public.blob.vercel-storage.com/affiches/a.svg",
      `${BONNE}?x=1`,
      "javascript:alert(1)",
      "",
      42,
    ]) {
      expect(estUrlAffiche(url), String(url)).toBe(false);
    }
  });
  it("ignore une adresse étrangère envoyée avec une demande", () => {
    const base = {
      communauteId: "c",
      salleId: "s",
      debut: "2027-01-20T14:00",
      fin: "2027-01-20T17:00",
      titre: "Atelier Flutter",
      format: "Atelier",
      themes: ["Mobile"],
      description: "Un atelier pour découvrir Flutter et créer sa première application mobile.",
      capacite: "20",
    };
    expect(schemaDemande.parse({ ...base, affiche: "https://exemple.org/piege.jpg" }).affiche).toBeNull();
    expect(schemaDemande.parse({ ...base, affiche: BONNE }).affiche).toBe(BONNE);
  });
});

describe("lecture d'une affiche par l'IA", () => {
  it("transforme une réponse complète en champs du formulaire", () => {
    const r = interpreterReponseIA(
      JSON.stringify({
        estAffiche: true,
        titre: "  Atelier   Flutter  ",
        description: "Découvrir Flutter en 3 heures.",
        date: "2027-01-20",
        heureDebut: "9:30",
        heureFin: "12:00",
        format: "Atelier",
        themes: ["Mobile", "Inconnu", "Mobile"],
        capacite: 30,
      }),
      MAINTENANT,
    );
    expect(r).toEqual({
      estAffiche: true,
      champs: {
        titre: "Atelier Flutter",
        description: "Découvrir Flutter en 3 heures.",
        debut: "2027-01-20T09:30",
        fin: "2027-01-20T12:00",
        format: "Atelier",
        themes: ["Mobile"],
        capacite: "30",
      },
    });
  });

  it("abandonne les valeurs douteuses au lieu de les deviner", () => {
    const passee = interpreterReponseIA(JSON.stringify({ estAffiche: true, date: "2026-11-01", heureDebut: "18:00" }), MAINTENANT);
    expect(passee?.champs.debut).toBeUndefined();
    const finAvant = interpreterReponseIA(JSON.stringify({ estAffiche: true, date: "2027-01-20", heureDebut: "18:00", heureFin: "10:00" }), MAINTENANT);
    expect(finAvant?.champs).toEqual({ debut: "2027-01-20T18:00" });
    const impossible = interpreterReponseIA(JSON.stringify({ estAffiche: true, date: "2027-02-30", heureDebut: "18:00" }), MAINTENANT);
    expect(impossible?.champs.debut).toBeUndefined();
    const mauvaisFormat = interpreterReponseIA(JSON.stringify({ estAffiche: true, format: "Concert", capacite: -4 }), MAINTENANT);
    expect(mauvaisFormat?.champs).toEqual({});
  });

  it("accepte une réponse entourée de balises de code et signale une image qui n'est pas une affiche", () => {
    expect(interpreterReponseIA('```json\n{"estAffiche": false}\n```', MAINTENANT)).toEqual({ estAffiche: false, champs: {} });
  });

  it("renvoie null pour une réponse illisible", () => {
    expect(interpreterReponseIA("Désolé, je ne peux pas.", MAINTENANT)).toBeNull();
    expect(interpreterReponseIA("[1,2]", MAINTENANT)).toBeNull();
  });
});

describe("appel à Gemini (simulé)", () => {
  it("envoie l'image en ligne avec un schéma JSON, et lit la réponse", async () => {
    vi.stubEnv("GEMINI_API_KEY", "cle-de-test");
    vi.resetModules();
    const appels: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      appels.push({ url, init });
      const texte = JSON.stringify({ estAffiche: true, titre: "Meetup IA", date: "2027-03-04", heureDebut: "17:00" });
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: texte }] } }] }), { status: 200 });
    });
    const { lireAfficheParIA } = await import("@/lib/ia/gemini");
    const r = await lireAfficheParIA(new TextEncoder().encode("image").buffer as ArrayBuffer, "image/jpeg", new Date(MAINTENANT));
    expect(r).toEqual({ estAffiche: true, champs: { titre: "Meetup IA", debut: "2027-03-04T17:00" } });
    expect(appels[0].url).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/[^/]+:generateContent$/);
    expect((appels[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("cle-de-test");
    const corps = JSON.parse(String(appels[0].init.body));
    expect(corps.contents[0].parts[0].inlineData).toEqual({ mimeType: "image/jpeg", data: Buffer.from("image").toString("base64") });
    expect(corps.generationConfig.responseMimeType).toBe("application/json");
  });

  it("renvoie null si Gemini répond une erreur ou ne répond pas", async () => {
    vi.stubEnv("GEMINI_API_KEY", "cle-de-test");
    vi.resetModules();
    vi.stubGlobal("fetch", async () => new Response("quota", { status: 429 }));
    const { lireAfficheParIA } = await import("@/lib/ia/gemini");
    const erreur = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await lireAfficheParIA(new ArrayBuffer(4), "image/jpeg")).toBeNull();
    vi.stubGlobal("fetch", async () => {
      throw new Error("réseau coupé");
    });
    expect(await lireAfficheParIA(new ArrayBuffer(4), "image/jpeg")).toBeNull();
    erreur.mockRestore();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
});
