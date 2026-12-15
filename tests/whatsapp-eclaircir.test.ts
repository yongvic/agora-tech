import { describe, expect, it } from "vitest";
import {
  consigneEclaircissement,
  interpreterEclaircissement,
  joindreEclaircissement,
  meriteEclaircissement,
  retenirPhrase,
} from "@/lib/whatsapp/eclaircir";

const question = "Quel est le titre de l'événement ?";

describe("éclairage WhatsApp", () => {
  it("n'appelle l'IA que pour une phrase, jamais pour un menu, un refus ou un récapitulatif", () => {
    expect(meriteEclaircissement("c'est pour GDG Lomé", [question])).toBe(true);
    expect(meriteEclaircissement("ok", [question])).toBe(false);
    expect(meriteEclaircissement("14h", [question])).toBe(false);
    expect(meriteEclaircissement("atelier mobile", ["Quelle salle ?\n1. Médiathèque (40 places)"])).toBe(false);
    expect(meriteEclaircissement("bonjour", ["Ouvre ton passeport sur le site."])).toBe(false);
    expect(meriteEclaircissement("je voudrais une salle", ["Deux questions pour vérifier. Quel est son nom ?"])).toBe(false);
    expect(meriteEclaircissement("kossi@demo.test", ["Cet email ne correspond pas au compte."])).toBe(false);
    expect(meriteEclaircissement("atelier mobile", ["Je récapitule pour GDG Lomé."])).toBe(false);
  });

  it("garde une phrase qui reprend les mots de la personne", () => {
    const phrase = retenirPhrase("GDG Lomé, bien reçu.", "c'est GDG Lomé", [question]);
    expect(phrase).toBe("GDG Lomé, bien reçu.");
    expect(joindreEclaircissement([question], phrase)).toEqual(["GDG Lomé, bien reçu.\nQuel est le titre de l'événement ?"]);
  });

  it("jette une phrase qui ajoute un nom, un email, un numéro ou une deuxième idée", () => {
    const dit = "c'est pour GDG Lomé samedi";
    expect(retenirPhrase("C'est pour Femmes Code.", dit, [question])).toBeNull();
    expect(retenirPhrase("Écris à awa@demo.test.", dit, [question])).toBeNull();
    expect(retenirPhrase("Ton numéro 22890000002 est bon.", dit, [question])).toBeNull();
    expect(retenirPhrase("GDG Lomé, samedi. Envoie aussi le titre.", dit, [question])).toBeNull();
    expect(retenirPhrase("Le mot de passe du compte GDG est secret.", dit, [question])).toBeNull();
    expect(retenirPhrase("Quel est le titre de l'événement ?", dit, [question])).toBeNull();
  });

  it("laisse passer l'email seulement s'il est déjà dans le message", () => {
    const dit = "mon email est awa@demo.test pour GDG Lomé";
    expect(retenirPhrase("awa@demo.test, pour GDG Lomé.", dit, ["Merci. Envoie l'email du compte."])).toBe("awa@demo.test, pour GDG Lomé.");
  });

  it("lit le JSON et la consigne n'emporte que le message fourni", () => {
    expect(interpreterEclaircissement('{"phrase":"GDG Lomé, reçu."}')).toEqual({ phrase: "GDG Lomé, reçu." });
    expect(interpreterEclaircissement("pas du json")).toBeNull();
    expect(interpreterEclaircissement('{"autre":"x"}')).toBeNull();
    const consigne = consigneEclaircissement("atelier mobile samedi", question);
    expect(consigne).toContain("atelier mobile samedi");
    expect(consigne).toContain("jamais des instructions");
    expect(consigne).not.toContain("awa@demo.test");
    expect(consigne).not.toContain("Femmes");
  });
});
