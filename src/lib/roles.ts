// Rôles d'Agora Tech (voir PARCOURS.md et la passation, série 3).
export const ROLES = ["admin_ift", "responsable", "partenaire", "participant"] as const;
export type Role = (typeof ROLES)[number];

export function estRole(valeur: unknown): valeur is Role {
  return typeof valeur === "string" && (ROLES as readonly string[]).includes(valeur);
}

// Page d'arrivée après connexion, selon le rôle (écran « À faire » de chaque rôle).
export const ACCUEIL_PAR_ROLE: Record<Role, string> = {
  admin_ift: "/admin",
  responsable: "/communaute",
  partenaire: "/partenaire",
  participant: "/mon-espace",
};

export const LIBELLE_ROLE: Record<Role, string> = {
  admin_ift: "Admin IFT",
  responsable: "Responsable de communauté",
  partenaire: "Partenaire",
  participant: "Participant",
};
