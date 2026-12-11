import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { validerEtPublier } from "@/lib/demandes";
import { versDateLocale } from "@/lib/evenements";
import { inscrire } from "@/lib/inscriptions";
import { modifierEvenement, type DonneesModification } from "@/lib/modification";
import { creerDemande, creerUser, deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

const donnees = (e: { titre: string; description: string; format: string; themes: string[]; capacite: number }, autres: Partial<DonneesModification> = {}) =>
  ({ titre: e.titre, description: e.description, format: e.format as DonneesModification["format"], themes: e.themes as DonneesModification["themes"], capacite: e.capacite, ...autres }) as DonneesModification;

describe("modifier un événement publié", () => {
  it("met à jour la fiche et la demande, sans changer l'adresse de la page", async () => {
    const { evenement, demande } = await scenarioEvenement();
    const r = await modifierEvenement(evenement.id, { admin: false }, donnees(evenement, { titre: "Nouveau titre de l'atelier" }));
    expect(r).toMatchObject({ ok: true, slug: evenement.slug, horaireChange: false });
    expect((await db.evenement.findUniqueOrThrow({ where: { id: evenement.id } })).titre).toBe("Nouveau titre de l'atelier");
    expect((await db.demandeSalle.findUniqueOrThrow({ where: { id: demande.id } })).titre).toBe("Nouveau titre de l'atelier");
  });

  it("fait avancer la liste d'attente quand la capacité augmente", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 1 });
    const [a, b, c] = [await creerUser(), await creerUser(), await creerUser()];
    for (const u of [a, b, c]) await inscrire(u.id, evenement.id);
    const r = await modifierEvenement(evenement.id, { admin: false }, donnees(evenement, { capacite: 2 }));
    expect(r.ok && r.promus).toEqual([b.id]);
    expect(await db.inscription.count({ where: { evenementId: evenement.id, statut: "inscrit" } })).toBe(2);
  });

  it("refuse une capacité sous le nombre d'inscrits ou au-dessus de la salle", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 3 });
    await inscrire((await creerUser()).id, evenement.id);
    await inscrire((await creerUser()).id, evenement.id);
    expect((await modifierEvenement(evenement.id, { admin: false }, donnees(evenement, { capacite: 1 }))).ok).toBe(false);
    expect((await modifierEvenement(evenement.id, { admin: false }, donnees(evenement, { capacite: 999 }))).ok).toBe(false);
  });

  it("ignore un horaire envoyé par un responsable", async () => {
    const { evenement } = await scenarioEvenement();
    const ailleurs = new Date(evenement.debut.getTime() + 24 * 3600_000);
    const r = await modifierEvenement(evenement.id, { admin: false }, donnees(evenement, { debut: versDateLocale(ailleurs), fin: versDateLocale(new Date(ailleurs.getTime() + 3600_000)) }));
    expect(r.ok && r.horaireChange).toBe(false);
    expect((await db.evenement.findUniqueOrThrow({ where: { id: evenement.id } })).debut.toISOString()).toBe(evenement.debut.toISOString());
  });

  it("l'IFT déplace l'horaire si la salle est libre, et refuse un créneau pris", async () => {
    const { evenement, communaute, salle, responsable, admin } = await scenarioEvenement({ dansHeures: 72 });
    // Une autre réservation validée dans la même salle, 24 h plus tard.
    const autre = await creerDemande({ communauteId: communaute.id, salleId: salle.id, demandeurId: responsable.id, dansHeures: 96 });
    await validerEtPublier(autre.id, admin.id, { statutsAttendus: ["en_attente"] });

    const pris = await modifierEvenement(evenement.id, { admin: true }, donnees(evenement, { debut: versDateLocale(autre.debut), fin: versDateLocale(autre.fin) }));
    expect(pris.ok).toBe(false);

    const libre = new Date(evenement.debut.getTime() + 6 * 3600_000);
    const r = await modifierEvenement(evenement.id, { admin: true }, donnees(evenement, { debut: versDateLocale(libre), fin: versDateLocale(new Date(libre.getTime() + 2 * 3600_000)) }));
    expect(r.ok && r.horaireChange).toBe(true);
    const ev = await db.evenement.findUniqueOrThrow({ where: { id: evenement.id }, include: { demande: true } });
    expect(ev.debut.toISOString()).toBe(new Date(versDateLocale(libre) + ":00Z").toISOString());
    expect(ev.demande?.debut.toISOString()).toBe(ev.debut.toISOString());
  });

  it("n'est plus possible une fois l'événement commencé", async () => {
    const { evenement } = await scenarioEvenement();
    await deplacerEvenement(evenement.id, -1);
    expect((await modifierEvenement(evenement.id, { admin: true }, donnees(evenement))).ok).toBe(false);
  });
});
