import { beforeEach, expect, it } from "vitest";
import { db } from "@/lib/db";
import { galerieCommunaute } from "@/lib/communautes";
import { accentCommunaute, themesCommuns } from "@/lib/identite-communaute";
import { deplacerEvenement, scenarioEvenement, viderBase } from "./aide";

beforeEach(viderBase);

it("réserve la galerie aux photos décrites et explicitement autorisées", async () => {
  const { communaute, evenement } = await scenarioEvenement();
  const photo = { evenementId: evenement.id, url: "/images/test.webp", description: "Salle vide" };
  await db.photo.createMany({ data: [photo, { ...photo, description: null, consentementGalerie: true }] });
  const autorisee = await db.photo.create({ data: { ...photo, consentementGalerie: true } });
  expect(await galerieCommunaute(communaute.id, Date.now())).toEqual([]);
  await deplacerEvenement(evenement.id, -4);
  expect((await galerieCommunaute(communaute.id, Date.now())).map(p => p.id)).toEqual([autorisee.id]);
  await db.photo.update({ where: { id: autorisee.id }, data: { consentementGalerie: false } });
  expect(await galerieCommunaute(communaute.id, Date.now())).toEqual([]);
});

it("utilise la palette IFT et rapproche les thèmes sans doublons", () => {
  expect(accentCommunaute("#dd3333")).toBe("#DD3333");
  expect(accentCommunaute("red")).toBe("#1E73BE");
  expect(themesCommuns([" WEB ", "web", "IA"], ["Web", "Design"])).toBe(1);
});
