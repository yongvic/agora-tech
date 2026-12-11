import { beforeEach, describe, expect, it } from "vitest";
import { assurerAttestation } from "@/lib/apres";
import { anonymiserCompte, changerRoleCompte, NOM_ANONYME } from "@/lib/comptes";
import { db } from "@/lib/db";
import { calculerImpact } from "@/lib/impact";
import { inscrire } from "@/lib/inscriptions";
import { rattacherResponsable } from "@/lib/responsables";
import { creerCommunaute, creerUser, deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

describe("rôles", () => {
  it("refuse « responsable » à un compte qui ne gère aucune communauté", async () => {
    const admin = await creerUser({ role: "admin_ift" });
    const u = await creerUser();
    expect((await changerRoleCompte(admin.id, u.id, "responsable")).ok).toBe(false);
    expect((await changerRoleCompte(admin.id, u.id, "partenaire")).ok).toBe(false);
  });

  it("retirer « responsable » retire aussi la gestion des communautés", async () => {
    const admin = await creerUser({ role: "admin_ift" });
    const u = await creerUser({ role: "responsable" });
    await creerCommunaute(u.id);
    expect((await changerRoleCompte(admin.id, u.id, "participant")).ok).toBe(true);
    expect(await db.responsableCommunaute.count({ where: { userId: u.id } })).toBe(0);
  });

  it("garde toujours au moins un admin", async () => {
    const a = await creerUser({ role: "admin_ift" });
    const b = await creerUser({ role: "admin_ift" });
    expect((await changerRoleCompte(a.id, b.id, "participant")).ok).toBe(true);
    expect((await changerRoleCompte(a.id, a.id, "participant")).ok).toBe(false);
  });

  it("un partenaire rattaché à une communauté devient responsable", async () => {
    const u = await creerUser({ role: "partenaire" });
    const c = await creerCommunaute();
    await rattacherResponsable(c.id, u.id);
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).role).toBe("responsable");
  });
});

describe("suppression de compte (anonymisation)", () => {
  it("efface l'identité, libère les places à venir et garde les chiffres", async () => {
    const passe = await scenarioEvenement({ dansHeures: 1 });
    const futur = await scenarioEvenement({ capacite: 1 });
    const u = await creerUser({ nom: "Yawa Mensah", email: "yawa@exemple.org" });
    const suivant = await creerUser();
    await db.passeport.create({ data: { userId: u.id, qrToken: "ancien-jeton" } });
    await db.presence.create({ data: { evenementId: passe.evenement.id, userId: u.id, mode: "qr", scanneeLe: new Date() } });
    await db.avis.create({ data: { evenementId: passe.evenement.id, userId: u.id, note: 5, commentaire: "Super atelier, merci Yawa" } });
    await deplacerEvenement(passe.evenement.id, -5);
    await assurerAttestation(passe.evenement.id, u.id);
    await inscrire(u.id, futur.evenement.id);
    await inscrire(suivant.id, futur.evenement.id);

    const r = await anonymiserCompte(u.id);
    expect(r.ok && r.promus).toEqual([{ userId: suivant.id, evenementId: futur.evenement.id }]);

    const apres = await db.user.findUniqueOrThrow({ where: { id: u.id }, include: { passeport: true } });
    expect([apres.name, apres.telephone, apres.email.endsWith("@agora.invalid")]).toEqual([NOM_ANONYME, null, true]);
    expect(apres.passeport?.qrToken).not.toBe("ancien-jeton");
    expect(await db.attestation.count({ where: { userId: u.id } })).toBe(0);
    expect((await db.avis.findFirstOrThrow({ where: { userId: u.id } })).commentaire).toBeNull();
    // L'impact compte toujours la présence.
    expect((await calculerImpact({ annee: new Date().getUTCFullYear() }, Date.now())).presences).toBe(1);
  });

  it("refuse de supprimer le dernier admin", async () => {
    const a = await creerUser({ role: "admin_ift" });
    expect((await anonymiserCompte(a.id)).ok).toBe(false);
  });
});
