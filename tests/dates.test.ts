import { beforeEach, describe, expect, it } from "vitest";
import { conventionsAEcheance, joursRestants, lireJour, statutAffiche, JOUR, PREAVIS_JOURS } from "@/lib/conventions";
import { db } from "@/lib/db";
import { lireDateLocale, versDateLocale } from "@/lib/evenements";
import { confirmeeDOffice } from "@/lib/inscriptions";
import { creerCommunaute, viderBase } from "./aide";

// Lomé = UTC+0 : toutes les bornes de journée sont des minuits UTC.
const minuit = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();

describe("dates saisies", () => {
  it("lit une date et heure locale valide", () => {
    expect(lireDateLocale("2027-01-09T14:00")?.toISOString()).toBe("2027-01-09T14:00:00.000Z");
  });
  it("refuse les dates impossibles et les formats invalides", () => {
    expect(lireDateLocale("2027-02-30T10:00")).toBeNull();
    expect(lireDateLocale("2027-01-09 14:00")).toBeNull();
    expect(lireDateLocale(42)).toBeNull();
    expect(lireJour("2027-02-29")).toBeNull();
    expect(lireJour("2028-02-29")?.toISOString()).toBe("2028-02-29T00:00:00.000Z");
  });
  it("fait l'aller-retour avec le champ datetime-local", () => {
    expect(versDateLocale(lireDateLocale("2027-01-09T14:05"))).toBe("2027-01-09T14:05");
  });
});

describe("confirmation d'office (J-2)", () => {
  const maintenant = minuit("2027-03-10") + 9 * 3600_000; // 10 mars, 9 h
  it("confirme d'office une place prise après l'envoi de la demande J-2", () => {
    expect(confirmeeDOffice(new Date(minuit("2027-03-12") + 23 * 3600_000), maintenant)).toBe(true);
  });
  it("ne confirme pas d'office une place prise avant J-2", () => {
    expect(confirmeeDOffice(new Date(minuit("2027-03-13") + 8 * 3600_000), maintenant)).toBe(false);
  });
});

describe("échéance des conventions", () => {
  const echeance = new Date(minuit("2027-06-30"));
  it("reste active jusqu'à la fin du jour d'échéance", () => {
    expect(statutAffiche({ statut: "active", dateEcheance: echeance }, minuit("2027-06-30") + 23 * 3600_000)).toBe("a_renouveler");
    expect(statutAffiche({ statut: "active", dateEcheance: echeance }, minuit("2027-07-01"))).toBe("expiree");
    expect(joursRestants(echeance, minuit("2027-06-30"))).toBe(1);
  });
  it("passe « à renouveler » exactement à 60 jours", () => {
    const fin = echeance.getTime() + JOUR;
    expect(statutAffiche({ statut: "active", dateEcheance: echeance }, fin - PREAVIS_JOURS * JOUR - 1)).toBe("active");
    expect(statutAffiche({ statut: "active", dateEcheance: echeance }, fin - PREAVIS_JOURS * JOUR)).toBe("a_renouveler");
  });
});

describe("compteur « à renouveler » de l'accueil admin", () => {
  beforeEach(viderBase);
  it("compte les mêmes conventions que le statut affiché", async () => {
    const c = await creerCommunaute();
    const maintenant = minuit("2027-03-01");
    const dans = (jours: number) => new Date(maintenant + jours * JOUR);
    for (const jours of [58, 59, 60, 200]) {
      await db.convention.create({ data: { communauteId: c.id, objet: "Convention test", dateEffet: dans(-300), dateEcheance: dans(jours) } });
    }
    const conventions = await db.convention.findMany();
    const attendu = conventions.filter((x) => statutAffiche({ statut: "active", dateEcheance: x.dateEcheance }, maintenant) !== "active").length;
    expect(await conventionsAEcheance(maintenant)).toBe(attendu);
    expect(attendu).toBe(2);
  });
});
