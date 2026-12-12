import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { evenementPublic, heure, jourLong } from "@/lib/evenements";
import { LOGO, logoDataUri } from "@/lib/marque";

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

export const afficheLisible = (url: string | null | undefined): url is string => Boolean(url && /\.(jpg|png)$/.test(url));

// story : 1080 × 1920, plein écran pour les statuts WhatsApp et les stories (même dessin que le portrait).
export async function afficheEvenement(slug: string, format: "paysage" | "portrait" | "story") {
  const e = await evenementPublic(slug);
  if (!e) return null;
  const portrait = format !== "paysage";
  const taille = format === "story" ? { width: 1080, height: 1920 } : portrait ? { width: 1080, height: 1350 } : { width: 1200, height: 630 };
  const titre = e.titre.length > 70 ? `${e.titre.slice(0, 68)}…` : e.titre;
  // Aperçu des liens : la vraie affiche à droite quand il y en a une (JPEG ou PNG, lisibles par next/og).
  const avecAffiche = !portrait && afficheLisible(e.affiche);
  const texte = (
      <div
        style={{
          width: avecAffiche ? taille.width - 470 : "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: format === "story" ? "160px 90px" : portrait ? 90 : 64,
          background: "#14213D",
          backgroundImage: "radial-gradient(circle at 85% 10%, rgba(226,87,43,0.55), transparent 45%), radial-gradient(circle at 10% 95%, rgba(58,91,165,0.6), transparent 45%)",
          color: "#F7F3EC",
          fontFamily: "Barlow",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: portrait ? 40 : 32, letterSpacing: 2, fontFamily: "Barlow Condensed", fontWeight: 600 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- image générée par next/og */}
          <img src={logoDataUri("#F7F3EC")} alt="Agora Tech" height={portrait ? 64 : 50} width={Math.round(((portrait ? 64 : 50) * LOGO.largeur) / LOGO.hauteur)} />
          <div style={{ display: "flex", opacity: 0.75 }}>{e.format.toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: portrait ? 28 : 18 }}>
          <div style={{ display: "flex", fontSize: portrait ? 40 : 30, color: "#F2915F", fontWeight: 600 }}>{e.communaute.nom}</div>
          <div style={{ display: "flex", fontFamily: "Barlow Condensed", fontSize: portrait ? 120 : 84, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase" }}>{titre}</div>
          <div style={{ display: "flex", fontSize: portrait ? 42 : 32, opacity: 0.9 }}>
            {jourLong(e.debut)} · {heure(e.debut)}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: portrait ? 32 : 24, opacity: 0.85 }}>
          <div style={{ display: "flex", flexShrink: 1, paddingRight: 24 }}>{e.salle ? `${e.salle.nom} · ` : ""}Institut français du Togo, Lomé</div>
          {/* Un événement annulé ne doit pas circuler comme une invitation. */}
          <div style={{ display: "flex", background: e.statut === "annule" ? "#991B1B" : "#C2410C", color: "#fff", borderRadius: 999, padding: portrait ? "18px 34px" : "12px 24px", fontWeight: 600, flexShrink: 0, whiteSpace: "nowrap" }}>
            {e.statut === "annule" ? "Événement annulé" : "Inscription gratuite"}
          </div>
        </div>
      </div>
  );
  return new ImageResponse(
    avecAffiche ? (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#14213D" }}>
        {texte}
        {/* eslint-disable-next-line @next/next/no-img-element -- rendu en image par next/og, pas dans une page */}
        <img src={e.affiche!} alt="" width={470} height={taille.height} style={{ width: 470, height: taille.height, objectFit: "cover" }} />
      </div>
    ) : (
      texte
    ),
    { ...taille, fonts: await chargerPolices() },
  );
}
