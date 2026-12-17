// Données de terrain vérifiées (voir docs/communautes-reelles.md et docs/images-terrain.md) :
// logos officiels, temps forts datés et photos réelles des communautés tech de Lomé.
// Module sans accès base : utilisable côté serveur comme côté client.
//
// Avant une mise en ligne publique, chaque communauté doit valider l'usage de son logo et de ses photos.
// La photo de l'IFT (Wikimedia Commons) est sous licence CC BY-SA 4.0 : l'attribution reste affichée.

export type PhotoTerrain = {
  id: string;
  src: string;
  largeur: number;
  hauteur: number;
  alt: string;
  legende: string;
  evenement: string;
  date: string;
  credit: string;
  source: string;
  licence?: string;
  // Visuel graphique (bannière, affiche) : affiché en entier plutôt que recadré.
  visuel?: boolean;
};

export type TempsFort = {
  titre: string;
  // Premier jour, AAAA-MM-JJ (Lomé = UTC).
  date: string;
  dateLibelle: string;
  lieu: string;
  source: string;
};

export type CommunauteTerrain = {
  slug: string;
  nom: string;
  logo: string;
  site: string;
  tempsForts: TempsFort[];
};

export const COMMUNAUTES_TERRAIN: CommunauteTerrain[] = [
  {
    slug: "gdg-lome",
    nom: "GDG Lomé",
    logo: "/terrain/logos/gdg-lome.webp",
    site: "https://gdg.community.dev/gdg-lome/",
    tempsForts: [
      {
        titre: "DevFest Lomé 2026 : bâtir l'avenir de l'agritech",
        date: "2026-12-12",
        dateLibelle: "12 décembre 2026",
        lieu: "Lomé",
        source: "https://gdg.community.dev/events/details/google-gdg-lome-presents-devfest-lome-2026-batir-lavenir-de-lagritech/",
      },
    ],
  },
  {
    slug: "tdev",
    nom: "TDEV",
    logo: "/terrain/logos/tdev.webp",
    site: "https://ourtdev.com/",
    tempsForts: [
      {
        titre: "TDEV Festival 2026",
        date: "2026-11-21",
        dateLibelle: "21 et 22 novembre 2026",
        lieu: "Lomé",
        source: "https://media.secretsdelatech.com/tdev-festival-2026-bilan-lome-partenariats-innovations",
      },
    ],
  },
  {
    slug: "python-togo",
    nom: "Python Togo",
    logo: "/terrain/logos/python-togo.webp",
    site: "https://pytogo.org/",
    tempsForts: [
      {
        titre: "PyCon Togo 2026",
        date: "2026-08-28",
        dateLibelle: "28 au 30 août 2026",
        lieu: "Lomé",
        source: "https://report.pytogo.org/report-pycon-togo-2026/conference-background",
      },
    ],
  },
  {
    slug: "les-pros-de-la-tech",
    nom: "Les Pros de la Tech",
    logo: "/terrain/logos/les-pros-de-la-tech.webp",
    site: "https://www.linkedin.com/company/les-pros-de-la-tech/",
    tempsForts: [
      {
        titre: "Tech Meetup LPT · Édition 6 « Finir l'année en lumière »",
        date: "2026-12-19",
        dateLibelle: "samedi 19 décembre 2026",
        lieu: "Lomé",
        source: "https://luma.com/wysf1rcg",
      },
      {
        titre: "Atelier Vibe Coding à l'IFT",
        date: "2026-11-11",
        dateLibelle: "11 novembre 2026",
        lieu: "Institut français du Togo",
        source: "https://www.linkedin.com/posts/les-pros-de-la-tech_novembrenum%C3%A9rique-techmeetup-lesprosdelatech-activity-7526624347453870080-MrLy",
      },
    ],
  },
];

export const LOGO_DEVFEST_2026 = "/terrain/logos/devfest-lome-2026.webp";

// « GDG Lomé », « gdg-lome », « GDG  lome » -> « gdg-lome »
export function cleTerrain(texte: string) {
  return texte
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const PAR_CLE = new Map(COMMUNAUTES_TERRAIN.flatMap((c) => [[c.slug, c], [cleTerrain(c.nom), c]] as const));

export function communauteTerrain(c: { slug?: string | null; nom?: string | null }) {
  return (c.slug ? PAR_CLE.get(cleTerrain(c.slug)) : undefined) ?? (c.nom ? PAR_CLE.get(cleTerrain(c.nom)) : undefined);
}

// Logo envoyé par la communauté s'il existe, sinon son logo officiel repéré sur le terrain, sinon null (initiales).
export function logoCommunaute(c: { logo?: string | null; slug?: string | null; nom?: string | null }) {
  return c.logo || communauteTerrain(c)?.logo || null;
}

// Temps forts réels, du plus récent au plus ancien.
export function tempsFortsTerrain() {
  return COMMUNAUTES_TERRAIN.flatMap((c) => c.tempsForts.map((t) => ({ ...t, communaute: c }))).sort((a, b) => b.date.localeCompare(a.date));
}

const TDEV = { evenement: "TDEV Festival 2026", date: "21-22 nov. 2026", credit: "TDEV / Secrets de la Tech", source: "https://media.secretsdelatech.com/tdev-festival-2026-bilan-lome-partenariats-innovations" };

// Sélection de la galerie d'accueil, dans l'ordre de la mosaïque.
export const GALERIE_TERRAIN: PhotoTerrain[] = [
  { id: "tdev-groupe", src: "/terrain/galerie/tdev-festival-2026-groupe.webp", largeur: 1400, hauteur: 933, alt: "Photo de groupe des participants du TDEV Festival 2026 devant le bâtiment.", legende: "Les participants réunis pour la photo de groupe", ...TDEV },
  { id: "ift-jardin", src: "/terrain/galerie/ift-jardin.webp", largeur: 800, hauteur: 1000, alt: "Le jardin de l'Institut français du Togo et sa sculpture en forme d'ancre.", legende: "Le jardin de l'Institut français du Togo, à Lomé", evenement: "Institut français du Togo", date: "Lomé", credit: "AKE Amazan, Wikimedia Commons", source: "https://commons.wikimedia.org/wiki/File:Institut_fran%C3%A7ais_du_Togo.jpg", licence: "CC BY-SA 4.0" },
  { id: "pycon-equipe", src: "/terrain/galerie/pycon-togo-2026-equipe.webp", largeur: 1600, hauteur: 1067, alt: "L'équipe d'organisation de PyCon Togo 2026 pose devant les kakémonos.", legende: "L'équipe d'organisation de PyCon Togo", evenement: "PyCon Togo 2026", date: "28-30 août 2026", credit: "Python Togo", source: "https://report.pytogo.org/report-pycon-togo-2026/conference-background" },
  { id: "tdev-idees", src: "/terrain/galerie/tdev-festival-2026-idees.webp", largeur: 1400, hauteur: 933, alt: "Des participants écrivent leurs idées sur un grand mur blanc au TDEV Festival 2026.", legende: "Le mur des idées", ...TDEV },
  { id: "tdev-binome", src: "/terrain/galerie/tdev-festival-2026-binome.webp", largeur: 1400, hauteur: 933, alt: "Deux participantes travaillent ensemble sur un ordinateur portable.", legende: "En binôme sur un projet", ...TDEV },
  { id: "tdev-panel", src: "/terrain/galerie/tdev-festival-2026-panel.webp", largeur: 1400, hauteur: 933, alt: "Trois intervenants assis sur scène pendant un panel du TDEV Festival 2026.", legende: "Panel sur scène", ...TDEV },
  { id: "devfest-banniere", src: "/terrain/galerie/devfest-lome-2026-banniere.webp", largeur: 1600, hauteur: 400, alt: "Bannière officielle du DevFest Lomé 2026, avec une illustration de la ville.", legende: "DevFest Lomé 2026 : bâtir l'avenir de l'agritech", evenement: "DevFest Lomé 2026", date: "12 déc. 2026", credit: "GDG Lomé", source: "https://gdg.community.dev/events/details/google-gdg-lome-presents-devfest-lome-2026-batir-lavenir-de-lagritech/", visuel: true },
];

// Autres images réelles disponibles (agenda, pages communauté).
export const IMAGES_TERRAIN = {
  meetupLpt6: { src: "/terrain/galerie/pros-de-la-tech-meetup-6.webp", largeur: 1200, hauteur: 630, alt: "Visuel officiel du Tech Meetup LPT édition 6, samedi 19 décembre 2026 à Lomé.", credit: "Les Pros de la Tech", source: "https://luma.com/wysf1rcg" },
  tdevAtelier: { src: "/terrain/galerie/tdev-festival-2026-atelier.webp", largeur: 1400, hauteur: 933, alt: "Atelier autour d'une table avec des ordinateurs portables au TDEV Festival 2026.", ...TDEV },
  tdevSalle: { src: "/terrain/galerie/tdev-festival-2026-salle.webp", largeur: 1400, hauteur: 933, alt: "Une salle comble pendant une conférence du TDEV Festival 2026.", ...TDEV },
} as const;

// Une image réelle par communauté, pour sa page vitrine.
export function photoCommunaute(slug: string): { src: string; largeur: number; hauteur: number; alt: string; credit: string; source: string; visuel?: boolean } | undefined {
  const parId = (id: string) => GALERIE_TERRAIN.find((p) => p.id === id);
  switch (slug) {
    case "tdev": return IMAGES_TERRAIN.tdevSalle;
    case "python-togo": return parId("pycon-equipe");
    case "gdg-lome": return parId("devfest-banniere");
    case "les-pros-de-la-tech": return { ...IMAGES_TERRAIN.meetupLpt6, visuel: true };
    default: return undefined;
  }
}

// ---------- Icônes et fonds de remplacement (seulement si la communauté n'a ni logo ni visuel) ----------
// Icônes dessinées pour les communautés de démonstration sans logo réel.
const ICONES_COMMUNAUTES = new Set(["femmes-code-togo", "data-lome", "cyber-togo", "robotique-jeunes", "makers-kara", "design-lome"]);
// Fonds dessinés pour chaque communauté connue (celles qui ont un vrai logo gardent leur logo, mais n'ont pas de photo de couverture).
const FONDS_COMMUNAUTES = new Set([...ICONES_COMMUNAUTES, "gdg-lome", "tdev", "python-togo", "les-pros-de-la-tech"]);

const THEME_VISUEL: [RegExp, string][] = [
  [/^ia$|intelligence|machine/, "ia"],
  [/cyber|s[ée]curit/, "cyber"],
  [/data|donn[ée]e/, "data"],
  [/design|ux|ui/, "design"],
  [/robot/, "robotique"],
  [/hardware|maker|[ée]lectronique|iot/, "hardware"],
  [/mobile|android|ios/, "mobile"],
  [/cloud|devops/, "cloud"],
  [/web|front|javascript/, "web"],
];

function visuelParTheme(themes: string[] | null | undefined) {
  for (const t of themes ?? []) {
    const n = t.trim().toLowerCase();
    const trouve = THEME_VISUEL.find(([re]) => re.test(n));
    if (trouve) return "theme-" + trouve[1];
  }
  return "theme-code";
}

type CommunauteVisuel = { slug?: string | null; nom?: string | null; themes?: string[] | null };

function cleConnue(c: CommunauteVisuel, connues: Set<string>) {
  const cles = [c.slug, c.nom].filter((x): x is string => Boolean(x)).map(cleTerrain);
  return cles.find((k) => connues.has(k));
}

// Icône de remplacement : celle de la communauté si elle existe, sinon une icône choisie d'après ses thèmes.
export function iconeCommunaute(c: CommunauteVisuel) {
  return "/terrain/icones/" + (cleConnue(c, ICONES_COMMUNAUTES) ?? visuelParTheme(c.themes)) + ".svg";
}

// Fond de remplacement (bandeau de carte et de page) : celui de la communauté si elle existe, sinon selon ses thèmes.
export function fondCommunaute(c: CommunauteVisuel) {
  return "/terrain/fonds/" + (cleConnue(c, FONDS_COMMUNAUTES) ?? visuelParTheme(c.themes)) + ".svg";
}

// Visuel affiché à la place du logo : logo envoyé, sinon logo officiel repéré, sinon icône dessinée.
export function visuelLogoCommunaute(c: CommunauteVisuel & { logo?: string | null }) {
  return logoCommunaute(c) ?? iconeCommunaute(c);
}

