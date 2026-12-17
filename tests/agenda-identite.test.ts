import { afterEach, expect, it, vi } from "vitest";
import sharp from "sharp";
import { etatPlaces, repereAgenda } from "@/lib/agenda-regles";
import { imagePartage } from "@/lib/image-partage";

afterEach(() => vi.unstubAllGlobals());

it("distingue aujourd’hui, samedi et dimanche à Lomé, y compris au changement de mois", () => {
  const vendredi = Date.parse("2027-01-29T23:59:59Z");
  expect(repereAgenda(new Date("2027-01-29T00:00:00Z"), vendredi)).toBe("Aujourd’hui");
  expect(repereAgenda(new Date("2027-01-30T00:00:00Z"), vendredi)).toBe("Ce week-end");
  expect(repereAgenda(new Date("2027-01-31T23:59:59Z"), vendredi)).toBe("Ce week-end");
  expect(repereAgenda(new Date("2027-02-01T00:00:00Z"), vendredi)).toBeNull();
  expect(repereAgenda(new Date("2027-02-06T00:00:00Z"), Date.parse("2027-01-31T09:00:00Z"))).toBeNull();
});

it("borne la jauge et distingue les quatre états de capacité", () => {
  expect(etatPlaces(30, 0)).toMatchObject({ statut: "ouvert", pourcentage: 0 });
  expect(etatPlaces(30, 29)).toMatchObject({ statut: "limite", restantes: 1 });
  expect(etatPlaces(30, 35)).toMatchObject({ statut: "complet", compte: 30, pourcentage: 100 });
  expect(etatPlaces(0, 3)).toMatchObject({ statut: "inconnu", pourcentage: 0 });
});

it("convertit un logo WebP autorisé et conserve le repli sans logo ou image illisible", async () => {
  const fichier = await sharp({ create: { width: 240, height: 100, channels: 4, background: "#1E73BE" } }).webp().toBuffer();
  const fetch = vi.fn().mockResolvedValueOnce(new Response(new Uint8Array(fichier), { headers: { "content-type": "image/webp" } }))
    .mockResolvedValueOnce(new Response(new Uint8Array([0, 1, 2]), { headers: { "content-type": "image/webp" } }));
  vi.stubGlobal("fetch", fetch);
  const logo = "https://demo.public.blob.vercel-storage.com/logos/logo.webp";
  expect(await imagePartage(null, "logo")).toBeNull();
  expect(await imagePartage("https://pytogo.org/static/images/Py.png", "logo")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  const data = await imagePartage(logo, "logo");
  expect(data).toMatch(/^data:image\/png;base64,/);
  expect(await sharp(Buffer.from(data!.split(",")[1], "base64")).metadata()).toMatchObject({ width: 160, format: "png" });
  expect(await imagePartage(logo, "logo")).toBeNull();
});
