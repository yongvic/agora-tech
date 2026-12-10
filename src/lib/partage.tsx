import "server-only";
import { ImageResponse } from "next/og";
import { evenementPublic, heure, jourLong } from "@/lib/evenements";

// Partage en image (série 9) : l'affiche d'un événement, aux couleurs d'Agora Tech.
// Même dessin pour l'aperçu des liens (paysage) et l'image à télécharger pour les statuts (portrait).
export async function afficheEvenement(slug: string, format: "paysage" | "portrait") {
  const e = await evenementPublic(slug);
  if (!e) return null;
  const portrait = format === "portrait";
  const taille = portrait ? { width: 1080, height: 1350 } : { width: 1200, height: 630 };
  const titre = e.titre.length > 70 ? `${e.titre.slice(0, 68)}…` : e.titre;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: portrait ? 90 : 64,
          background: "#14213D",
          backgroundImage: "radial-gradient(circle at 85% 10%, rgba(226,87,43,0.55), transparent 45%), radial-gradient(circle at 10% 95%, rgba(58,91,165,0.6), transparent 45%)",
          color: "#F7F3EC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: portrait ? 34 : 28, letterSpacing: 2 }}>
          <div style={{ display: "flex", fontWeight: 800 }}>
            AGORA<span style={{ color: "#E2572B" }}>.</span>TECH
          </div>
          <div style={{ display: "flex", opacity: 0.75 }}>{e.format.toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: portrait ? 28 : 18 }}>
          <div style={{ display: "flex", fontSize: portrait ? 40 : 30, color: "#F2915F", fontWeight: 700 }}>{e.communaute.nom}</div>
          <div style={{ display: "flex", fontSize: portrait ? 96 : 66, fontWeight: 800, lineHeight: 1.02, textTransform: "uppercase" }}>{titre}</div>
          <div style={{ display: "flex", fontSize: portrait ? 42 : 32, opacity: 0.9 }}>
            {jourLong(e.debut)} · {heure(e.debut)}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: portrait ? 32 : 24, opacity: 0.85 }}>
          <div style={{ display: "flex", flexShrink: 1, paddingRight: 24 }}>{e.salle ? `${e.salle.nom} · ` : ""}Institut français du Togo, Lomé</div>
          <div style={{ display: "flex", background: "#C2410C", color: "#fff", borderRadius: 999, padding: portrait ? "18px 34px" : "12px 24px", fontWeight: 700, flexShrink: 0, whiteSpace: "nowrap" }}>
            Inscription gratuite
          </div>
        </div>
      </div>
    ),
    taille,
  );
}
