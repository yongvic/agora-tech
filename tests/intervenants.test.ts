import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { intervenantParJeton, intervenantPublic, intervenantsPublics, nouveauJeton } from "@/lib/intervenants";
import { schemaIntervenant, slugIntervenant } from "@/lib/intervenants-regles";
import { repondreAccord } from "@/app/intervenants/actions";
import { creerCommunaute, viderBase } from "./aide";

async function fiche() {
  const c = await creerCommunaute();
  const { jeton, empreinte } = nouveauJeton();
  const i = await db.intervenant.create({
    data: { slug: "ama-mensah", nom: "Ama Mensah", bio: "Développeuse mobile, elle anime les ateliers Flutter.", sujets: ["Flutter"], email: "ama@exemple.org", jetonConsentement: empreinte, communauteId: c.id },
  });
  return { i, jeton };
}

const reponse = (jeton: string, choix: string) => {
  const d = new FormData();
  d.set("jeton", jeton);
  d.set("choix", choix);
  return repondreAccord(d);
};

describe("annuaire des intervenants : consentement", () => {
  beforeEach(viderBase);

  it("règles de saisie : sujets dédoublonnés, liens https seulement, slug sans accents", () => {
    const r = schemaIntervenant.safeParse({ nom: "Ama Mensah", bio: "x".repeat(50), sujets: "Flutter, Dart, flutter , Dart", email: "AMA@exemple.org ", linkedin: "http://x.org" });
    expect(r.success).toBe(false);
    const ok = schemaIntervenant.parse({ nom: "Ama Mensah", bio: "x".repeat(50), sujets: "Flutter, Dart, Dart", email: "AMA@exemple.org" });
    expect(ok.sujets).toEqual(["Flutter", "Dart"]);
    expect(ok.email).toBe("ama@exemple.org");
    expect(slugIntervenant("Élodie K. Agbéko")).toBe("elodie-k-agbeko");
  });

  it("le jeton n'est stocké qu'en empreinte, et un jeton inventé ne donne rien", async () => {
    const { i, jeton } = await fiche();
    expect(i.jetonConsentement).not.toBe(jeton);
    expect((await intervenantParJeton(jeton))?.id).toBe(i.id);
    expect(await intervenantParJeton("x".repeat(32))).toBeNull();
    expect(await intervenantParJeton("../../etc")).toBeNull();
  });

  it("rien n'est public avant l'accord ; accord, puis retrait à tout moment", async () => {
    const { jeton } = await fiche();
    expect(await intervenantsPublics()).toHaveLength(0);
    expect(await intervenantPublic("ama-mensah")).toBeNull();

    await reponse(jeton, "accepter");
    expect((await intervenantsPublics()).map((i) => i.slug)).toEqual(["ama-mensah"]);
    expect((await db.intervenant.findFirstOrThrow()).consentementLe).not.toBeNull();

    await reponse(jeton, "refuser");
    const apres = await db.intervenant.findFirstOrThrow();
    expect(apres.statut).toBe("retire");
    expect(apres.consentementLe).toBeNull();
    expect(await intervenantPublic("ama-mensah")).toBeNull();
  });

  it("un refus avant publication reste un refus", async () => {
    const { jeton } = await fiche();
    await reponse(jeton, "refuser");
    expect((await db.intervenant.findFirstOrThrow()).statut).toBe("refuse");
  });
});
