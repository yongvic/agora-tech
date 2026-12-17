import { beforeEach, describe, expect, it } from "vitest";
import { prenomInitiale } from "@/lib/apres";
import { NOM_ANONYME } from "@/lib/comptes";
import { db } from "@/lib/db";
import { deciderCommunaute } from "@/lib/decisions-communaute";
import { creerCommunaute, creerUser, viderBase } from "./aide";

beforeEach(viderBase);

describe("date de première validation d'une communauté", () => {
  it("une suspension puis une réactivation ne la rendent pas « nouvelle »", async () => {
    const admin = await creerUser({ role: "admin_ift" });
    const c = await creerCommunaute(undefined, "candidature");
    expect((await deciderCommunaute(c.id, "valider", admin.id)).ok).toBe(true);
    const premiere = (await db.communaute.findUniqueOrThrow({ where: { id: c.id } })).valideeLe;
    expect(premiere).not.toBeNull();
    await new Promise((r) => setTimeout(r, 10));
    expect((await deciderCommunaute(c.id, "suspendre", admin.id)).ok).toBe(true);
    expect((await deciderCommunaute(c.id, "reactiver", admin.id)).ok).toBe(true);
    const apres = await db.communaute.findUniqueOrThrow({ where: { id: c.id } });
    expect(apres.valideeLe?.getTime()).toBe(premiere!.getTime());
    expect(apres.traiteeLe!.getTime()).toBeGreaterThan(premiere!.getTime());
  });
});

describe("avis d'un compte supprimé", () => {
  it("n'affiche plus de nom", () => {
    expect(prenomInitiale(NOM_ANONYME)).toBe("Participant·e");
    expect(prenomInitiale("Kossi Amegah")).toBe("Kossi A.");
  });
});
