import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { evenementPublic, heure, jourLong, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { LOGO, logoDataUri } from "@/lib/marque";
import { initiales } from "@/lib/communautes";
import { accentCommunaute } from "@/lib/identite-communaute";
import { imagePartage } from "@/lib/image-partage";

// Partage en image (série 9) : l'affiche d'un événement, aux couleurs d'Agora Tech.
// Même dessin pour l'aperçu des liens (paysage) et l'image à télécharger pour les statuts (portrait).
// Polices de la charte (Barlow Condensed pour les titres, Barlow pour le texte), licence OFL : src/assets/polices.
const police = (fichier: string) => readFile(join(process.cwd(), "src/assets/polices", fichier));
let polices: Promise<{ name: string; data: Buffer; weight: 400 | 600 | 800; style: "normal" }[]> | null = null;
function chargerPolices() {
  polices ??= Promise.all([
    police("BarlowCondensed-ExtraBold.ttf").then((data) => ({ name: "Barlow Condensed", data, weight: 800 as const, style: "normal" as const })),
    police("BarlowCondensed-SemiBold.ttf").then((data) => ({ name: "Barlow Condensed", data, weight: 600 as const, style: "normal" as const })),
    police("Barlow-Regular.ttf").then((data) => ({ name: "Barlow", data, weight: 400 as const, style: "normal" as const })),
    police("Barlow-SemiBold.ttf").then((data) => ({ name: "Barlow", data, weight: 600 as const, style: "normal" as const })),
  ]);
  return polices;
}

// story : 1080 × 1920, plein écran pour les statuts WhatsApp et les stories (même dessin que le portrait).
export async function afficheEvenement(slug: string, format: "paysage" | "portrait" | "story") {
  const e = await evenementPublic(slug);
  if (!e || !STATUTS_ORGANISATRICE.includes(e.communaute.statut)) return null;
  const portrait = format !== "paysage";
  const taille = format === "story" ? { width: 1080, height: 1920 } : portrait ? { width: 1080, height: 1350 } : { width: 1200, height: 630 };
  const titre = e.titre.length > 70 ? `${e.titre.slice(0, 68)}…` : e.titre;
  const accent = accentCommunaute(e.communaute.couleurAccent);
  const [logo, illustration] = await Promise.all([
    imagePartage(e.communaute.logo, "logo"),
    !portrait ? imagePartage(e.affiche, "affiche") : null,
  ]);
  const largeurLogo = portrait ? 84 : 62;
  const texte = (
      <div
        style={{
          width: illustration ? taille.width - 390 : "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: format === "story" ? "160px 90px" : portrait ? 90 : 64,
          background: "#11455F",
          backgroundImage: `radial-gradient(circle at 90% 5%, ${accent}40, transparent 48%)`,
          borderTop: `12px solid ${accent}`,
          color: "#FFFFFF",
          fontFamily: "Barlow",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: portrait ? 40 : 32, letterSpacing: 2, fontFamily: "Barlow Condensed", fontWeight: 600 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- image générée par next/og */}
          <img src={logoDataUri("#FFFFFF")} alt="Agora Tech" height={portrait ? 64 : 50} width={Math.round(((portrait ? 64 : 50) * LOGO.largeur) / LOGO.hauteur)} />
          <div style={{ display: "flex", opacity: 0.75 }}>{e.format.toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: portrait ? 28 : 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: portrait ? 40 : 30, color: "#91DAFF", fontWeight: 600 }}>
            <div style={{ display: "flex", width: largeurLogo, height: largeurLogo, flexShrink: 0, borderRadius: 12, background: "#fff", color: "#11455F", alignItems: "center", justifyContent: "center", borderBottom: `5px solid ${accent}` }}>
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- rendu par next/og
                <img src={logo} alt="" width={largeurLogo - 16} height={largeurLogo - 16} style={{ objectFit: "contain" }} />
              ) : initiales(e.communaute.nom)}
            </div>
            <div style={{ display: "flex", flex: 1 }}>{e.communaute.nom}</div>
          </div>
          <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontSize: portrait ? (titre.length > 45 ? 98 : 118) : (illustration || titre.length > 50 ? 64 : 82), fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase" }}>{titre}</div>
          <div style={{ display: "flex", fontSize: portrait ? 42 : 32, opacity: 0.9 }}>
            {jourLong(e.debut)} · {heure(e.debut)}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: portrait ? 32 : 24, opacity: 0.85 }}>
          <div style={{ display: "flex", flexShrink: 1, paddingRight: 24 }}>{e.salle ? `${e.salle.nom} · ` : ""}Institut français du Togo, Lomé</div>
          {/* Un événement annulé ne doit pas circuler comme une invitation. */}
          <div style={{ display: "flex", background: e.statut === "annule" ? "#991B1B" : "#1E73BE", color: "#fff", borderRadius: 999, padding: portrait ? "18px 34px" : "12px 24px", fontWeight: 600, flexShrink: 0, whiteSpace: "nowrap" }}>
            {e.statut === "annule" ? "Événement annulé" : "Inscription gratuite"}
          </div>
        </div>
      </div>
  );
  return new ImageResponse(
    illustration ? (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#11455F" }}>
        {texte}
        {/* eslint-disable-next-line @next/next/no-img-element -- rendu en image par next/og, pas dans une page */}
        <img src={illustration} alt="" width={390} height={taille.height} style={{ width: 390, height: taille.height, objectFit: "cover" }} />
      </div>
    ) : (
      texte
    ),
    { ...taille, fonts: await chargerPolices() },
  );
}
