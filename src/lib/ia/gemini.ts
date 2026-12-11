import "server-only";
import { consigneIA, interpreterReponseIA, SCHEMA_REPONSE_IA, type LectureAffiche } from "./champs-affiche";

// Lecture d'images par Gemini (choix de la série 11, voir PLAN_TECHNIQUE.md), en appel REST direct.
// Clé : GEMINI_API_KEY (aistudio.google.com). Modèle réglable par GEMINI_MODEL.
// Sans clé, l'IA est simplement absente : l'envoi d'affiche marche, les champs se remplissent à la main.
export const iaActive = Boolean(process.env.GEMINI_API_KEY);
const MODELE = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const DELAI_MS = 25_000;

export async function lireAfficheParIA(image: ArrayBuffer, typeMime: string, maintenant = new Date()): Promise<LectureAffiche | null> {
  if (!iaActive) return null;
  const aujourdhui = maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const corps = {
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType: typeMime, data: Buffer.from(image).toString("base64") } }, { text: consigneIA(aujourdhui) }],
      },
    ],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: SCHEMA_REPONSE_IA },
  };
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODELE)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify(corps),
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (!r.ok) {
      console.error(`Gemini : réponse ${r.status}`, (await r.text()).slice(0, 300));
      return null;
    }
    const json = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const texte = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    return interpreterReponseIA(texte, maintenant.getTime());
  } catch (e) {
    console.error("Gemini :", e instanceof Error ? e.message : e);
    return null;
  }
}

