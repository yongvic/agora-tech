import "server-only";
import { consigneIA, interpreterReponseIA, SCHEMA_REPONSE_IA, type LectureAffiche } from "./champs-affiche";

// Lecture d'images par Gemini (choix de la série 11, voir PLAN_TECHNIQUE.md), en appel REST direct.
// Clé : GEMINI_API_KEY (aistudio.google.com). Sans clé, l'IA est simplement absente : l'envoi
// d'affiche marche, les champs se remplissent à la main.
export const iaActive = Boolean(process.env.GEMINI_API_KEY);

// Modèles essayés dans l'ordre. Le quota gratuit est compté par modèle : quand le premier est épuisé
// (ou retiré, ou en panne), le suivant prend le relais. Réglable par GEMINI_MODELES (liste séparée
// par des virgules) ; GEMINI_MODEL, l'ancien réglage, passe alors en tête.
const MODELES_PAR_DEFAUT = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen"];
export function listeModeles(env: NodeJS.ProcessEnv = process.env) {
  const liste = env.GEMINI_MODELES?.split(",").map((m) => m.trim()).filter(Boolean) ?? MODELES_PAR_DEFAUT;
  return [...new Set([env.GEMINI_MODEL?.trim(), ...liste].filter((m): m is string => Boolean(m)))];
}

const DELAI_PAR_MODELE_MS = 15_000;
// La personne attend devant son formulaire : au-delà, on abandonne et elle remplit à la main.
const DELAI_TOTAL_MS = 40_000;
// Un modèle épuisé n'est pas réessayé avant ce délai (mémoire de l'instance serveur, perdue au redémarrage).
const PAUSE_APRES_QUOTA_MS = 10 * 60_000;
const enPause = new Map<string, number>();

// Ce que l'on fait d'une réponse d'erreur : passer au modèle suivant, ou s'arrêter là.
// 429 (quota), 404 (modèle retiré ou inconnu), 5xx (panne) et délai dépassé : modèle suivant.
// 400, 401, 403 (clé refusée, requête invalide) : les autres modèles répondraient pareil, on s'arrête.
export function suiteApresErreur(statut: number): "modele_suivant" | "arret" {
  return statut === 429 || statut === 404 || statut === 408 || statut >= 500 ? "modele_suivant" : "arret";
}

export async function lireAfficheParIA(image: ArrayBuffer, typeMime: string, maintenant = new Date()): Promise<LectureAffiche | null> {
  if (!iaActive) return null;
  const aujourdhui = maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const corps = JSON.stringify({
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType: typeMime, data: Buffer.from(image).toString("base64") } }, { text: consigneIA(aujourdhui) }],
      },
    ],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: SCHEMA_REPONSE_IA },
  });
  const fin = Date.now() + DELAI_TOTAL_MS;
  const modeles = listeModeles();
  // Si tous les modèles sont en pause, on retente quand même le premier : la pause n'est qu'une estimation.
  const aEssayer = modeles.filter((m) => (enPause.get(m) ?? 0) <= Date.now());
  for (const modele of aEssayer.length ? aEssayer : modeles.slice(0, 1)) {
    const reste = fin - Date.now();
    if (reste < 3_000) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modele)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
        body: corps,
        signal: AbortSignal.timeout(Math.min(DELAI_PAR_MODELE_MS, reste)),
      });
      if (!r.ok) {
        console.error(`Gemini (${modele}) : réponse ${r.status}`, (await r.text()).slice(0, 300));
        if (r.status === 429) enPause.set(modele, Date.now() + PAUSE_APRES_QUOTA_MS);
        if (suiteApresErreur(r.status) === "arret") return null;
        continue;
      }
      const json = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const texte = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const lecture = interpreterReponseIA(texte, maintenant.getTime());
      // Réponse illisible (coupée, mal formée) : un autre modèle fera peut-être mieux.
      if (lecture) return lecture;
      console.error(`Gemini (${modele}) : réponse illisible`);
    } catch (e) {
      // Délai dépassé ou réseau coupé : modèle suivant.
      console.error(`Gemini (${modele}) :`, e instanceof Error ? e.message : e);
    }
  }
  return null;
}
