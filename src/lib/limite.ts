import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

// Limite de tentatives pour les actions serveur sensibles (connexion, inscription, mot de passe oublié).
// Better Auth ne limite que les appels HTTP à /api/auth ; nos actions appellent auth.api directement.
// Compteur en base (une seule opération atomique) : il tient entre les instances serverless.

export const MINUTE = 60_000;

// Ajoute une tentative pour `cle` et dit si la limite est dépassée sur la fenêtre en cours.
export async function depasse(cle: string, max: number, fenetreMs: number): Promise<boolean> {
  const [ligne] = await db.$queryRaw<{ compte: number }[]>`
    INSERT INTO limite_debit (cle, compte, debut) VALUES (${cle}, 1, now())
    ON CONFLICT (cle) DO UPDATE SET
      compte = CASE WHEN limite_debit.debut < now() - make_interval(secs => ${fenetreMs / 1000}) THEN 1 ELSE limite_debit.compte + 1 END,
      debut = CASE WHEN limite_debit.debut < now() - make_interval(secs => ${fenetreMs / 1000}) THEN now() ELSE limite_debit.debut END
    RETURNING compte`;
  return ligne.compte > max;
}

// Plusieurs limites à la fois (par email et par adresse IP, par exemple) : toutes sont comptées.
export async function unDepasse(regles: { cle: string; max: number; fenetreMs: number }[]) {
  const resultats = await Promise.all(regles.map((r) => depasse(r.cle, r.max, r.fenetreMs)));
  return resultats.some(Boolean);
}

// Adresse IP de la requête en cours (Vercel la place en tête de x-forwarded-for).
export async function adresseIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "inconnue";
}

// Nettoyage quotidien des compteurs expirés.
export async function nettoyerLimites(maintenant = Date.now()) {
  const r = await db.limiteDebit.deleteMany({ where: { debut: { lt: new Date(maintenant - 24 * 3600_000) } } });
  return r.count;
}
