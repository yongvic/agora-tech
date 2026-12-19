// Rubriques de l'espace admin (barre latérale et palette de commandes).
export const NAV: { libelle: string; href?: string; section?: string }[] = [
  { libelle: "À faire", href: "/admin" },
  { libelle: "Demandes de salle", href: "/admin/demandes" },
  { libelle: "Salles", href: "/admin/salles" },
  { libelle: "Écosystème", section: "Écosystème" },
  { libelle: "Communautés", href: "/admin/communautes" },
  { libelle: "Partenaires", href: "/admin/partenaires" },
  { libelle: "Conventions", href: "/admin/conventions" },
  { libelle: "Impact", href: "/admin/impact" },
  { libelle: "Notion", href: "/admin/notion" },
  { libelle: "Animation", section: "Animation" },
  { libelle: "Trophées", href: "/admin/trophees" },
  { libelle: "Opportunités", href: "/admin/opportunites" },
  { libelle: "Lettre d'info", href: "/admin/lettre" },
  { libelle: "Canaux", href: "/admin/canaux" },
  { libelle: "Modération", href: "/admin/moderation" },
  { libelle: "Comptes", href: "/admin/comptes" },
];
