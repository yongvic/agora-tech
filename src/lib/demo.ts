// Site de démonstration (variable AGORA_DEMO=1) : données fictives remises à zéro chaque nuit,
// aucun email envoyé, pages non indexées par les moteurs de recherche. Notion : seulement un espace
// propre à la démo (NOTION_DEMO_TOKEN, NOTION_DEMO_PAGE_ID), jamais celui de l'IFT.
export const estDemo = process.env.AGORA_DEMO === "1";

export const COMPTES_DEMO = [
  { email: "admin@demo.test", qui: "Admin IFT", detail: "valide les salles, les communautés, les partenaires" },
  { email: "awa@demo.test", qui: "Responsable", detail: "GDG Lomé et Femmes & Code Togo" },
  { email: "kossi@demo.test", qui: "Participant", detail: "inscriptions, QR d'entrée, attestations" },
  { email: "sena@demo.test", qui: "Partenaire", detail: "soutien aux événements" },
] as const;
