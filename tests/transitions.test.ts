import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { deciderCommunaute, MOTIF_SUSPENSION } from "@/lib/decisions-communaute";
import { annulerEvenementPublie, changerStatutDemande, validerEtPublier } from "@/lib/demandes";
import { evenementsAVenir } from "@/lib/evenements";
import { desinscrire, inscrire } from "@/lib/inscriptions";
import { creerCommunaute, creerDemande, creerSalle, creerUser, deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

async function demandeEnAttente() {
  const responsable = await creerUser({ role: "responsable" });
  const admin = await creerUser({ role: "admin_ift" });
  const communaute = await creerCommunaute(responsable.id);
  const salle = await creerSalle();
  const demande = await creerDemande({ communauteId: communaute.id, salleId: salle.id, demandeurId: responsable.id });
  return { responsable, admin, communaute, salle, demande };
}

const statut = async (id: string) => (await db.demandeSalle.findUniqueOrThrow({ where: { id } })).statut;

describe("transitions d'une demande de salle", () => {
  it("valider deux fois ne publie qu'un événement et ne plante pas", async () => {
    const { admin, demande } = await demandeEnAttente();
    const [a, b] = await Promise.all([
      validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] }),
      validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] }),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect(await db.evenement.count({ where: { demandeId: demande.id } })).toBe(1);
  });

  it("un refus arrivé après la validation n'écrase pas la validation", async () => {
    const { admin, demande } = await demandeEnAttente();
    await validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] });
    expect(await changerStatutDemande(demande.id, ["en_attente"], { statut: "refusee", motif: "trop tard" })).toBe(false);
    expect(await statut(demande.id)).toBe("validee");
  });

  it("une annulation du responsable arrivée après la validation n'écrase pas la validation", async () => {
    const { admin, demande } = await demandeEnAttente();
    await validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] });
    expect(await changerStatutDemande(demande.id, ["en_attente", "contre_proposition"], { statut: "annulee" })).toBe(false);
    expect(await statut(demande.id)).toBe("validee");
  });

  it("une validation arrivée après l'annulation ne publie rien", async () => {
    const { admin, demande } = await demandeEnAttente();
    await changerStatutDemande(demande.id, ["en_attente", "contre_proposition"], { statut: "annulee" });
    const r = await validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] });
    expect(r.ok).toBe(false);
    expect(await db.evenement.count()).toBe(0);
  });

  it("le responsable ne peut accepter qu'une contre-proposition encore en cours", async () => {
    const { demande } = await demandeEnAttente();
    const debut = new Date(Date.now() + 96 * 3600_000);
    const fin = new Date(debut.getTime() + 2 * 3600_000);
    await changerStatutDemande(demande.id, ["en_attente"], { statut: "contre_proposition", contreDebut: debut, contreFin: fin });
    const r = await validerEtPublier(demande.id, null, { statutsAttendus: ["contre_proposition"], creneau: { debut, fin } });
    expect(r.ok).toBe(true);
    expect((await db.evenement.findFirstOrThrow()).debut.toISOString()).toBe(debut.toISOString());
    const encore = await validerEtPublier(demande.id, null, { statutsAttendus: ["contre_proposition"], creneau: { debut, fin } });
    expect(encore.ok).toBe(false);
  });

  it("refuse toujours un créneau déjà réservé", async () => {
    const { admin, communaute, salle, responsable, demande } = await demandeEnAttente();
    await validerEtPublier(demande.id, admin.id, { statutsAttendus: ["en_attente"] });
    const meme = await creerDemande({ communauteId: communaute.id, salleId: salle.id, demandeurId: responsable.id });
    const r = await validerEtPublier(meme.id, admin.id, { statutsAttendus: ["en_attente"] });
    expect(r.ok).toBe(false);
    expect(r.ok ? 0 : r.conflits.length).toBe(1);
  });
});

describe("annulation d'un événement publié", () => {
  it("le responsable peut annuler avant le début", async () => {
    const { demande } = await scenarioEvenement();
    expect((await annulerEvenementPublie(demande.id, { admin: false })).ok).toBe(true);
    expect((await db.evenement.findFirstOrThrow()).statut).toBe("annule");
    expect(await statut(demande.id)).toBe("annulee");
  });

  it("le responsable ne peut plus annuler une fois l'événement commencé", async () => {
    const { demande, evenement } = await scenarioEvenement();
    await deplacerEvenement(evenement.id, -1);
    expect((await annulerEvenementPublie(demande.id, { admin: false })).ok).toBe(false);
    expect((await db.evenement.findFirstOrThrow()).statut).toBe("publie");
  });

  it("après le début, l'IFT doit donner un motif", async () => {
    const { demande, evenement } = await scenarioEvenement();
    await deplacerEvenement(evenement.id, -30);
    expect((await annulerEvenementPublie(demande.id, { admin: true })).ok).toBe(false);
    expect((await annulerEvenementPublie(demande.id, { admin: true, motif: "Événement fictif" })).ok).toBe(true);
    expect((await db.demandeSalle.findUniqueOrThrow({ where: { id: demande.id } })).motif).toBe("Événement fictif");
  });
});

describe("désinscription", () => {
  it("est refusée une fois l'événement commencé, sans promouvoir la liste d'attente", async () => {
    const { evenement } = await scenarioEvenement({ capacite: 1 });
    const [a, b] = [await creerUser(), await creerUser()];
    await inscrire(a.id, evenement.id);
    await inscrire(b.id, evenement.id);
    await deplacerEvenement(evenement.id, -1);
    expect((await desinscrire(a.id, evenement.id)).ok).toBe(false);
    expect((await db.inscription.findFirstOrThrow({ where: { userId: b.id } })).statut).toBe("en_attente");
  });
});

describe("suspension d'une communauté", () => {
  it("annule seulement les événements cochés et garde les autres visibles et ouverts", async () => {
    const { communaute, admin, salle, responsable, evenement: garde } = await scenarioEvenement({ dansHeures: 48 });
    const autre = await creerDemande({ communauteId: communaute.id, salleId: salle.id, demandeurId: responsable.id, dansHeures: 120 });
    const r1 = await validerEtPublier(autre.id, admin.id, { statutsAttendus: ["en_attente"] });
    const annule = await db.evenement.findUniqueOrThrow({ where: { slug: r1.ok ? r1.slug : "" } });

    const r = await deciderCommunaute(communaute.id, "suspendre", admin.id, { evenementsAAnnuler: [annule.id] });
    expect(r).toMatchObject({ ok: true, evenementsAnnules: [annule.slug] });
    expect((await db.evenement.findUniqueOrThrow({ where: { id: annule.id } })).statut).toBe("annule");
    expect((await db.demandeSalle.findUniqueOrThrow({ where: { id: autre.id } })).motif).toBe(MOTIF_SUSPENSION);

    const agenda = await evenementsAVenir(new Date().toISOString());
    expect(agenda.map((e) => e.id)).toEqual([garde.id]);
    expect((await inscrire((await creerUser()).id, garde.id)).ok).toBe(true);
  });

  it("n'annule pas les événements d'une autre communauté glissés dans le formulaire", async () => {
    const { communaute, admin } = await scenarioEvenement();
    const { evenement: etranger } = await scenarioEvenement();
    await deciderCommunaute(communaute.id, "suspendre", admin.id, { evenementsAAnnuler: [etranger.id] });
    expect((await db.evenement.findUniqueOrThrow({ where: { id: etranger.id } })).statut).toBe("publie");
  });

  it("deux décisions simultanées ne s'appliquent qu'une fois", async () => {
    const admin = await creerUser({ role: "admin_ift" });
    const c = await creerCommunaute(undefined, "candidature");
    const [a, b] = await Promise.all([
      deciderCommunaute(c.id, "valider", admin.id),
      deciderCommunaute(c.id, "refuser", admin.id, { motif: "Doublon" }),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
  });
});
