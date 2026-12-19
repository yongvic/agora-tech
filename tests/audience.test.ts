import { describe, expect, it } from "vitest";
import { filtrerAudience } from "@/lib/audience";

const origine = "https://agora.example";

describe("mesure d’audience", () => {
  it.each([
    ["/?source=lettre#agenda", "/"],
    ["/recherche?q=exemple%40demo.test", "/recherche"],
    ["/evenements/atelier-web-2026-12-19/?token=prive#inscription", "/evenements/atelier-web-2026-12-19"],
    ["/communautes/gdg-lome#adhesion", "/communautes/gdg-lome"],
  ])("conserve la page publique %s sans paramètres ni ancre", (entree, attendue) => {
    expect(filtrerAudience({ type: "pageview", url: origine + entree })).toEqual({
      type: "pageview", url: origine + attendue,
    });
  });

  it.each([
    "/admin/impact", "/communaute/membres", "/mon-espace/passeport", "/partenaire",
    "/intervenants/accord/jeton", "/intervenants/profil-nominatif", "/attestations/code",
    "/nouveau-mot-de-passe?token=prive", "/evenements/atelier-web/avis",
    "/confirmer/jeton", "/desabonner/jeton", "/page-inconnue",
  ])("ne compte pas %s", (chemin) => {
    expect(filtrerAudience({ type: "pageview", url: origine + chemin })).toBeNull();
  });

  it("ignore les événements personnalisés et les URL malformées", () => {
    expect(filtrerAudience({ type: "event", url: origine })).toBeNull();
    expect(filtrerAudience({ type: "pageview", url: "adresse invalide" })).toBeNull();
  });
});
