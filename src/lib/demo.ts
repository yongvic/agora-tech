// Site de démonstration (variable AGORA_DEMO=1) : données fictives remises à zéro chaque nuit,
// aucun email envoyé, aucune écriture dans Notion, pages non indexées par les moteurs de recherche.
export const estDemo = process.env.AGORA_DEMO === "1";

export const COMPTES_DEMO = [
  { email: "admin@demo.test", qui: "Admin IFT", detail: "valide les salles, les communautés, les partenaires" },
  { email: "awa@demo.test", qui: "Responsable", detail: "GDG Lomé et Femmes & Code Togo" },
  { email: "kossi@demo.test", qui: "Participant", detail: "inscriptions, QR d'entrée, attestations" },
  { email: "sena@demo.test", qui: "Partenaire", detail: "soutien aux événements" },
] as const;
