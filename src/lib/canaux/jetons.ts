import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Liens signés des emails (confirmer sa venue, se désabonner) : utilisables sans se connecter,
// impossibles à fabriquer sans le secret du serveur.
const signer = (usage: string, id: string) =>
  createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(`${usage}:${id}`).digest("base64url").slice(0, 32);

export function creerJeton(usage: "confirmer" | "desabonner", id: string) {
  return `${id}.${signer(usage, id)}`;
}

export function lireJeton(usage: "confirmer" | "desabonner", jeton: string) {
  const [id, signature] = jeton.split(".");
  if (!id || !signature || !process.env.BETTER_AUTH_SECRET) return null;
  const attendu = Buffer.from(signer(usage, id));
  const recu = Buffer.from(signature);
  return attendu.length === recu.length && timingSafeEqual(attendu, recu) ? id : null;
}
