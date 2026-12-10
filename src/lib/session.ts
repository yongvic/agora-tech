import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ACCUEIL_PAR_ROLE, estRole, type Role } from "@/lib/roles";

// Session de la requête en cours (mise en cache pour la durée d'un rendu).
export const lireSession = cache(async () => {
  const entetes = await headers();
  // La vérification de session lit l'heure (expiration) : on signale à Next.js que c'est une lecture
  // propre à chaque requête, à ne jamais figer dans la page pré-générée.
  await io();
  return auth.api.getSession({ headers: entetes });
});

export function profilComplet(user: { telephone?: string | null; consentementLe?: Date | string | null }) {
  return Boolean(user.telephone && user.consentementLe);
}

// Vérification d'accès côté serveur : à appeler dans chaque page et action protégée.
// Le proxy ne fait qu'une vérification rapide ; la vraie décision se prend ici.
export async function exigerRole(...autorises: Role[]) {
  const session = await lireSession();
  if (!session) {
    redirect("/connexion");
  }
  // Compte créé avec Google : téléphone et accord manquent encore, on les demande avant tout espace.
  if (!profilComplet(session.user)) {
    redirect("/completer-profil");
  }
  const role = session.user.role;
  if (!estRole(role) || !autorises.includes(role)) {
    redirect(estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/");
  }
  return { ...session, role };
}
