import { beforeEach, describe, expect, it } from "vitest";
import { assurerAttestation, attestationParCode } from "@/lib/apres";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { depasse } from "@/lib/limite";
import { creerCommunaute, creerUser, deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

async function compteAvecMotDePasse(email: string, motDePasse: string) {
  const u = await creerUser({ email });
  const ctx = await auth.$context;
  await ctx.internalAdapter.linkAccount({ userId: u.id, providerId: "credential", accountId: u.id, password: await ctx.password.hash(motDePasse) });
  return u;
}

async function motDePasseValide(userId: string, motDePasse: string) {
  const ctx = await auth.$context;
  const compte = await db.account.findFirstOrThrow({ where: { userId, providerId: "credential" } });
  return ctx.password.verify({ hash: compte.password!, password: motDePasse });
}

// Le jeton envoyé par email est enregistré par Better Auth sous « reset-password:<jeton> ».
async function dernierJetonReinitialisation() {
  const v = await db.verification.findFirstOrThrow({ where: { identifier: { startsWith: "reset-password:" } }, orderBy: { createdAt: "desc" } });
  return v.identifier.slice("reset-password:".length);
}

describe("mot de passe oublié", () => {
  it("permet de choisir un nouveau mot de passe, une seule fois, et vérifie l'email", async () => {
    const u = await compteAvecMotDePasse("awa@exemple.org", "ancien-mot-de-passe");
    await auth.api.requestPasswordReset({ body: { email: "awa@exemple.org" } });
    const jeton = await dernierJetonReinitialisation();

    await auth.api.resetPassword({ body: { token: jeton, newPassword: "nouveau-mot-de-passe" } });
    expect(await motDePasseValide(u.id, "nouveau-mot-de-passe")).toBe(true);
    expect(await motDePasseValide(u.id, "ancien-mot-de-passe")).toBe(false);
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).emailVerified).toBe(true);

    await expect(auth.api.resetPassword({ body: { token: jeton, newPassword: "troisieme-essai" } })).rejects.toThrow();
  });

  it("rattache le contact d'une communauté validée une fois son email prouvé", async () => {
    const u = await compteAvecMotDePasse("contact@exemple.org", "ancien-mot-de-passe");
    const c = await creerCommunaute();
    await db.communaute.update({ where: { id: c.id }, data: { contactEmail: "contact@exemple.org" } });
    await auth.api.requestPasswordReset({ body: { email: "contact@exemple.org" } });
    await auth.api.resetPassword({ body: { token: await dernierJetonReinitialisation(), newPassword: "nouveau-mot-de-passe" } });
    expect(await db.responsableCommunaute.count({ where: { communauteId: c.id, userId: u.id } })).toBe(1);
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).role).toBe("responsable");
  });

  it("ne révèle pas si un compte existe", async () => {
    const r = await auth.api.requestPasswordReset({ body: { email: "personne@exemple.org" } });
    expect(r.status).toBe(true);
  });

  it("garde une trace de l'envoi sans conserver le lien", async () => {
    await compteAvecMotDePasse("kodjo@exemple.org", "ancien-mot-de-passe");
    await auth.api.requestPasswordReset({ body: { email: "kodjo@exemple.org" } });
    const trace = await db.fileMessage.findFirstOrThrow({ where: { canal: "email_direct" } });
    expect(trace.texte).not.toContain(await dernierJetonReinitialisation());
    expect(trace.html).toBeNull();
  });
});

describe("modification du compte par l'API brute", () => {
  it("refuse /api/auth/update-user (nom, téléphone, accord)", async () => {
    const reponse = await auth.handler(
      new Request("http://localhost:3000/api/auth/update-user", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Autre Nom" }) }),
    );
    expect(reponse.status).toBe(404);
  });
});

describe("attestation", () => {
  it("garde le nom du titulaire au moment de l'émission", async () => {
    const { evenement } = await scenarioEvenement();
    const p = await creerUser({ nom: "Afi Mensah" });
    await db.presence.create({ data: { evenementId: evenement.id, userId: p.id, mode: "qr", scanneeLe: new Date() } });
    await deplacerEvenement(evenement.id, -5);
    const a = await assurerAttestation(evenement.id, p.id);
    await db.user.update({ where: { id: p.id }, data: { name: "Quelqu'un d'autre" } });
    expect((await attestationParCode(a!.code))?.nomTitulaire).toBe("Afi Mensah");
  });
});

describe("limite de tentatives", () => {
  it("bloque au-delà du maximum puis repart à zéro après la fenêtre", async () => {
    const essais = [];
    for (let i = 0; i < 4; i++) essais.push(await depasse("test:cle", 3, 60_000));
    expect(essais).toEqual([false, false, false, true]);
    await db.limiteDebit.update({ where: { cle: "test:cle" }, data: { debut: new Date(Date.now() - 120_000) } });
    expect(await depasse("test:cle", 3, 60_000)).toBe(false);
  });

  // Rafale séquentielle : la base de test (PGlite) coupe la connexion sur des INSERT ... ON CONFLICT
  // concurrents sur la même clé. Sur Postgres (Neon), l'opération unique reste atomique.
  it("compte chaque tentative d'une rafale", async () => {
    const r: boolean[] = [];
    for (let i = 0; i < 10; i++) r.push(await depasse("test:rafale", 5, 60_000));
    expect(r.filter((x) => !x)).toHaveLength(5);
  });
});
