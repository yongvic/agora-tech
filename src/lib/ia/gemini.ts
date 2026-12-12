import "server-only";
import { consigneIA, consigneMessageIA, interpreterReponseIA, SCHEMA_REPONSE_IA, type LectureAffiche } from "./champs-affiche";

// Socle d'appel à Gemini (choix de la série 11, voir PLAN_TECHNIQUE.md), en appel REST direct.
// Clé : GEMINI_API_KEY (aistudio.google.com). Sans clé, l'IA est simplement absente : chaque fonction
// qui s'en sert garde un chemin manuel.
export const iaActive = Boolean(process.env.GEMINI_API_KEY);

// Modèles essayés dans l'ordre. Le quota gratuit est compté par modèle : quand le premier est épuisé
// (ou retiré, ou en panne), le suivant prend le relais. Réglable par GEMINI_MODELES (liste séparée
// par des virgules) ; GEMINI_MODEL, l'ancien réglage, passe alors en tête.
const MODELES_PAR_DEFAUT = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen"];
export function listeModeles(env: NodeJS.ProcessEnv = process.env) {
  const liste = env.GEMINI_MODELES?.split(",").map((m) => m.trim()).filter(Boolean) ?? MODELES_PAR_DEFAUT;
  return [...new Set([env.GEMINI_MODEL?.trim(), ...liste].filter((m): m is string => Boolean(m)))];
}

// Un modèle épuisé n'est pas réessayé avant ce délai (mémoire de l'instance serveur, perdue au redémarrage).
const PAUSE_APRES_QUOTA_MS = 10 * 60_000;
const enPause = new Map<string, number>();

// Ce que l'on fait d'une réponse d'erreur : passer au modèle suivant, ou s'arrêter là.
// 429 (quota), 404 (modèle retiré ou inconnu), 5xx (panne) et délai dépassé : modèle suivant.
// 400, 401, 403 (clé refusée, requête invalide) : les autres modèles répondraient pareil, on s'arrête.
export function suiteApresErreur(statut: number): "modele_suivant" | "arret" {
  return statut === 429 || statut === 404 || statut === 408 || statut >= 500 ? "modele_suivant" : "arret";
}

// Une partie de la demande : du texte, ou un fichier (image, PDF, audio) transmis tel quel.
export type PartieIA = string | { mime: string; donnees: ArrayBuffer | Uint8Array };

export type DemandeIA<T> = {
  parties: PartieIA[];
  schema: object; // schéma JSON imposé à la réponse (sortie structurée)
  interpreter: (texte: string) => T | null; // validation de la réponse ; null = illisible, modèle suivant
  delaiTotalMs?: number; // la personne attend : au-delà, on abandonne et elle fait à la main
  delaiModeleMs?: number;
  temperature?: number;
};

// Appel générique : essaie les modèles dans l'ordre, renvoie la première réponse valide, ou null.
export async function demanderIA<T>({ parties, schema, interpreter, delaiTotalMs = 40_000, delaiModeleMs = 15_000, temperature }: DemandeIA<T>): Promise<T | null> {
  if (!iaActive) return null;
  const corps = JSON.stringify({
    contents: [
      {
        role: "user",
        parts: parties.map((p) =>
          typeof p === "string" ? { text: p } : { inlineData: { mimeType: p.mime, data: Buffer.from(p.donnees instanceof Uint8Array ? p.donnees : new Uint8Array(p.donnees)).toString("base64") } },
        ),
      },
    ],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, ...(temperature !== undefined ? { temperature } : {}) },
  });
  const fin = Date.now() + delaiTotalMs;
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
        signal: AbortSignal.timeout(Math.min(delaiModeleMs, reste)),
      });
      if (!r.ok) {
        console.error(`Gemini (${modele}) : réponse ${r.status}`, (await r.text()).slice(0, 300));
        if (r.status === 429) enPause.set(modele, Date.now() + PAUSE_APRES_QUOTA_MS);
        if (suiteApresErreur(r.status) === "arret") return null;
        continue;
      }
      const json = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const texte = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const resultat = interpreter(texte);
      // Réponse illisible (coupée, mal formée) : un autre modèle fera peut-être mieux.
      if (resultat !== null) return resultat;
      console.error(`Gemini (${modele}) : réponse illisible`);
    } catch (e) {
      // Délai dépassé ou réseau coupé : modèle suivant.
      console.error(`Gemini (${modele}) :`, e instanceof Error ? e.message : e);
    }
  }
  return null;
}

// Lecture JSON tolérante (certains modèles entourent la réponse de ```json).
export function lireJson(brut: string): unknown {
  try {
    return JSON.parse(brut.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
  } catch {
    return null;
  }
}

const jourEnLettres = (maintenant: Date) =>
  maintenant.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export async function lireAfficheParIA(image: ArrayBuffer, typeMime: string, maintenant = new Date()): Promise<LectureAffiche | null> {
  return demanderIA({
    parties: [{ mime: typeMime, donnees: image }, consigneIA(jourEnLettres(maintenant))],
    schema: SCHEMA_REPONSE_IA,
    interpreter: (t) => interpreterReponseIA(t, maintenant.getTime()),
  });
}

// Message WhatsApp (ou email) collé : mêmes champs que l'affiche.
export async function lireMessageParIA(message: string, maintenant = new Date()): Promise<LectureAffiche | null> {
  return demanderIA({
    parties: [consigneMessageIA(jourEnLettres(maintenant)), `--- MESSAGE ---\n${message.slice(0, 6000)}\n--- FIN ---`],
    schema: SCHEMA_REPONSE_IA,
    interpreter: (t) => interpreterReponseIA(t, maintenant.getTime()),
  });
}
