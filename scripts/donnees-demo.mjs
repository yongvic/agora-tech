// Données de démonstration, partagées par la démo locale (scripts/demo.mjs), le build du site de
// démonstration en ligne (scripts/migrer.mjs) et sa remise à zéro nocturne (/api/demo/reinitialiser).
// Toutes les dates sont relatives au moment du remplissage : l'agenda reste toujours « à venir ».
//
// Comptes (mot de passe commun MOT_DE_PASSE_DEMO) :
//   admin@demo.test (admin IFT) · awa@demo.test (responsable) · kodjo@demo.test (responsable)
//   kossi@demo.test (participant) · sena@demo.test (partenaire validé)
//   elom@demo.test (responsable de Cyber Togo) · yawo@demo.test (partenaire en attente)
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";

export const MOT_DE_PASSE_DEMO = "agora-demo-2026";
const MOT_DE_PASSE = MOT_DE_PASSE_DEMO;
const H = 3600_000;
const J = 24 * H;

// Espace Blob de la démo, où scripts/affiches-demo.mjs dépose les affiches sous des noms fixes.
// Vide : les événements de démo n'ont pas d'affiche (le visuel généré prend le relais).
export const ESPACE_AFFICHES_DEMO = "https://drrwgq3h4cdulnia.public.blob.vercel-storage.com";
const afficheDemo = (cle) => (ESPACE_AFFICHES_DEMO ? `${ESPACE_AFFICHES_DEMO}/affiches/demo-${cle}.png` : null);

const COMMUNAUTES = { gdg: ["gdg-lome", "GDG Lomé"], femmes: ["femmes-code-togo", "Femmes & Code Togo"], data: ["data-lome", "Data Lomé"], cyber: ["cyber-togo", "Cyber Togo"] };

// Événements de démo. jours : décalage par rapport à aujourd'hui ; quand : a_venir, jour_j, passe, en_attente.
// accroche : la phrase de l'affiche ; description : la fiche complète.
export const EVENEMENTS_DEMO = [
  { cle: "flutter", c: "gdg", salle: 0, jours: 3, heure: 14, quand: "a_venir", titre: "Atelier Flutter pour débuter", format: "Atelier", themes: ["Mobile"], capacite: 30, inscrits: 18,
    accroche: "Ta première appli Android et iOS en un après-midi, avec un seul code.",
    description: "On installe Flutter ensemble, puis on construit pas à pas une petite appli de liste de courses : écrans, navigation, stockage sur le téléphone. Aucune expérience mobile demandée, il suffit de connaître les bases d'un langage de programmation. Apportez votre ordinateur chargé (8 Go de mémoire conseillés)." },
  { cle: "premier-site", c: "femmes", salle: 2, jours: 6, heure: 9, quand: "a_venir", titre: "Mon premier site web", format: "Formation", themes: ["Web"], capacite: 12, inscrits: 12, attente: 2,
    accroche: "Une matinée pour mettre en ligne ton propre site, sans rien installer.",
    description: "Formation réservée aux débutantes : HTML pour le contenu, CSS pour la mise en forme, puis mise en ligne gratuite. Chacune repart avec son site personnel publié. Petits groupes, trois mentores sur place." },
  { cle: "git", c: "femmes", salle: 0, jours: 8, heure: 15, quand: "a_venir", titre: "Git et GitHub en pratique", format: "Atelier", themes: ["Web"], capacite: 25, inscrits: 9,
    accroche: "Ne plus jamais perdre son code : versions, branches et travail à plusieurs.",
    description: "Atelier pratique : enregistrer ses versions, revenir en arrière, travailler en branches, proposer une modification sur le projet d'une autre personne. Exercices en binômes sur un vrai projet partagé." },
  { cle: "ctf", c: "cyber", salle: 2, jours: 9, heure: 9, duree: 7, quand: "a_venir", titre: "CTF débutants", format: "Hackathon", themes: ["Cyber"], capacite: 24, inscrits: 15,
    accroche: "Une journée de défis de sécurité en équipe, des premiers pas aux failles web.",
    description: "Capture the flag pensé pour les débutants : défis de cryptographie, d'analyse de fichiers et de failles web, par équipes de trois. Un temps d'explication suit chaque défi. Déjeuner offert, prix pour les trois premières équipes." },
  { cle: "ia-langues", c: "data", salle: 1, jours: 10, heure: 17, quand: "a_venir", titre: "Meetup IA et langues africaines", format: "Meetup", themes: ["IA", "Data"], capacite: 150, inscrits: 6,
    accroche: "Traduction en éwé et en kabiyè, voix et jeux de données ouverts.",
    description: "Trois courtes présentations sur la traduction automatique en éwé et en kabiyè, la reconnaissance vocale et la constitution de jeux de données ouverts, puis une table ronde avec des chercheuses de l'Université de Lomé. Échanges autour d'un verre pour finir." },
  { cle: "pme-arnaques", c: "cyber", salle: 1, jours: 13, heure: 18, duree: 2, quand: "a_venir", titre: "Protéger sa PME des arnaques en ligne", format: "Conférence", themes: ["Cyber"], capacite: 120, inscrits: 31,
    accroche: "Faux virements, comptes piratés, rançongiciels : les réflexes qui sauvent.",
    description: "Conférence ouverte aux commerçants, aux PME et aux associations. Cas réels vus au Togo, réflexes simples à mettre en place dès le lendemain, et questions-réponses avec deux spécialistes de la sécurité." },
  { cle: "cloud-api", c: "gdg", salle: 0, jours: 17, heure: 14, quand: "a_venir", titre: "Cloud : déployer son API", format: "Atelier", themes: ["Cloud"], capacite: 35, inscrits: 4,
    accroche: "De ton ordinateur à Internet : mettre une API en ligne, pas à pas.",
    description: "On part d'une petite API déjà écrite et on la met en ligne : conteneur, base de données, variables secrètes, surveillance. Prérequis : savoir lancer un programme en ligne de commande." },
  { cle: "data-sante", c: "data", salle: 0, jours: 24, heure: 16, duree: 2, quand: "a_venir", titre: "Data et santé publique", format: "Table ronde", themes: ["Data"], capacite: 40, inscrits: 11,
    accroche: "Ce que les données peuvent changer pour les centres de santé du Togo.",
    description: "Table ronde avec une épidémiologiste, un développeur de logiciels de santé et une responsable de district sanitaire : quelles données collecter, comment les protéger, et comment les rendre utiles sur le terrain." },
  { cle: "hackathon-marches", c: "femmes", salle: 1, jours: 31, heure: 9, duree: 9, quand: "a_venir", titre: "Hackathon : applis pour les marchés", format: "Hackathon", themes: ["Mobile", "Web"], capacite: 60, inscrits: 22,
    accroche: "Une journée pour imaginer les outils des commerçantes du grand marché.",
    description: "Par équipes mixtes, imaginez et prototypez une appli utile aux commerçantes de Lomé : stocks, crédit client, commandes par WhatsApp. Des commerçantes viennent présenter leurs besoins le matin et choisissent le prix du public le soir." },
  { cle: "projets-etudiants", c: "gdg", salle: 2, jours: 0, heure: 18, duree: 2, quand: "jour_j", titre: "Soirée projets étudiants", format: "Meetup", themes: ["Web", "Mobile"], capacite: 25, inscrits: 11,
    accroche: "Cinq équipes étudiantes présentent leur projet. À toi de voter.",
    description: "Cinq équipes étudiantes présentent en cinq minutes le projet sur lequel elles travaillent, puis le public vote pour celui qu'il aimerait voir aboutir. L'équipe gagnante est accompagnée par la communauté pendant trois mois." },
  { cle: "hackathon-donnees", c: "data", salle: 1, jours: -12, heure: 9, duree: 8, quand: "passe", titre: "Hackathon données ouvertes", format: "Hackathon", themes: ["Data"], capacite: 60,
    accroche: "Une journée pour faire parler les données publiques du Togo.",
    description: "Une journée pour explorer les données publiques du Togo (transports, éducation, météo) et en tirer des visualisations utiles. Équipes formées sur place." },
  { cle: "figma", c: "femmes", salle: 0, jours: -25, heure: 10, quand: "passe", titre: "Atelier Figma pour développeurs", format: "Atelier", themes: ["Design"], capacite: 30,
    accroche: "Lire une maquette, la découper et l'intégrer sans deviner.",
    description: "Comprendre une maquette Figma quand on est développeuse ou développeur : mesures, couleurs, composants, export des images, et échanges plus fluides avec les designers." },
  { cle: "kotlin", c: "gdg", salle: 0, jours: -40, heure: 10, quand: "passe", titre: "Introduction à Kotlin", format: "Formation", themes: ["Mobile"], capacite: 30,
    accroche: "Le langage des applis Android modernes, expliqué depuis zéro.",
    description: "Les bases du langage Kotlin : variables, fonctions, classes, listes et gestion des valeurs vides, avec des exercices courts corrigés ensemble." },
  { cle: "mots-de-passe", c: "cyber", salle: 2, jours: -55, heure: 17, duree: 2, quand: "passe", titre: "Mots de passe : le grand ménage", format: "Atelier", themes: ["Cyber"], capacite: 25,
    accroche: "Gestionnaire de mots de passe et double vérification, installés ensemble.",
    description: "Atelier pratique : installer un gestionnaire de mots de passe, activer la double vérification sur ses comptes importants et repérer un message d'hameçonnage." },
  { cle: "python-meetup", c: "data", salle: 1, jours: -70, heure: 17, duree: 2, quand: "passe", titre: "Meetup Python Lomé", format: "Meetup", themes: ["Data", "IA"], capacite: 80,
    accroche: "Trois retours d'expérience Python, du script au modèle en production.",
    description: "Trois retours d'expérience : automatiser la comptabilité d'une coopérative, prédire les pannes d'un réseau électrique, et mettre un modèle d'IA en production à petit budget." },
  { cle: "accessibilite", c: "femmes", salle: 0, jours: 3, heure: 15, quand: "en_attente", titre: "Atelier accessibilité web", format: "Atelier", themes: ["Web", "Design"], capacite: 20,
    accroche: "Des sites utilisables par tout le monde, lecteurs d'écran compris.",
    description: "Rendre un site utilisable par tout le monde : contrastes, navigation au clavier, textes pour les lecteurs d'écran. Tests en direct avec une personne malvoyante." },
  { cle: "python-analyse", c: "data", salle: 2, jours: 21, heure: 9, quand: "en_attente", titre: "Python pour l'analyse de données", format: "Formation", themes: ["Data"], capacite: 20,
    accroche: "Tableaux, graphiques et premières analyses avec pandas.",
    description: "Formation d'une matinée : charger un fichier de données, le nettoyer, calculer des indicateurs et tracer des graphiques avec pandas." },
  { cle: "osint", c: "cyber", salle: 0, jours: 15, heure: 14, quand: "en_attente", titre: "OSINT : enquêter en ligne", format: "Atelier", themes: ["Cyber"], capacite: 20,
    accroche: "Retrouver une information publique, vérifier une photo, démasquer un faux profil.",
    description: "Méthodes d'enquête en sources ouvertes : vérifier l'origine d'une photo, retrouver la trace d'un faux profil, protéger ses propres informations publiques. Exercices sur des cas fictifs." },
];
export const AFFICHES_DEMO = EVENEMENTS_DEMO.map((e) => ({ ...e, communauteSlug: COMMUNAUTES[e.c][0], communauteNom: COMMUNAUTES[e.c][1] }));

// Garde-fou : on ne vide une base que si elle est vide ou si c'est déjà une base de démonstration
// (le compte admin@demo.test existe). Une base de production n'a jamais ce compte.
export async function estBaseDeDemo(client) {
  const { rows } = await client.query(`SELECT count(*)::int AS n, count(*) FILTER (WHERE email = 'admin@demo.test')::int AS demo FROM "user"`);
  return rows[0].n === 0 || rows[0].demo > 0;
}

// Les anciennes démos donnaient le même téléphone à tout le monde : WhatsApp ne pouvait alors
// reconnaître personne. On ne touche qu'à ce numéro partagé, et qu'à une base de démonstration.
export async function distinguerTelephonesDemo(client) {
  if (!(await estBaseDeDemo(client))) return;
  const connus = [
    ["admin@demo.test", "+228 90 00 00 01"],
    ["awa@demo.test", "+228 90 00 00 02"],
    ["kodjo@demo.test", "+228 90 00 00 03"],
    ["kossi@demo.test", "+228 90 00 00 04"],
    ["sena@demo.test", "+228 90 00 00 05"],
    ["elom@demo.test", "+228 90 00 00 06"],
    ["yawo@demo.test", "+228 90 00 00 07"],
  ];
  for (const [email, tel] of connus) {
    await client.query(
      `UPDATE "user" SET telephone = $2, "updatedAt" = now() WHERE email = $1 AND right(regexp_replace(coalesce(telephone, ''), '\\D', '', 'g'), 8) = '90123456'`,
      [email, tel],
    );
  }
  const { rows } = await client.query(
    `SELECT id FROM "user" WHERE right(regexp_replace(coalesce(telephone, ''), '\\D', '', 'g'), 8) = '90123456' ORDER BY email`,
  );
  let i = 1;
  for (const r of rows) {
    const n = String(i++).padStart(6, "0");
    await client.query(`UPDATE "user" SET telephone = $2, "updatedAt" = now() WHERE id = $1`, [r.id, `+228 91 ${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 6)}`]);
  }
  for (const [slug, tel] of [
    ["gdg-lome", "+228 90 00 00 02"],
    ["femmes-code-togo", "+228 90 00 00 02"],
    ["data-lome", "+228 90 00 00 03"],
    ["cyber-togo", "+228 90 00 00 06"],
  ]) {
    await client.query(
      `UPDATE communaute SET "contactTelephone" = $2, "updatedAt" = now() WHERE slug = $1 AND right(regexp_replace("contactTelephone", '\\D', '', 'g'), 8) = '90000000'`,
      [slug, tel],
    );
  }
}

// Vide toutes les tables, puis remplit. Restent : l'historique des migrations, et les bases Notion déjà créées
// (sinon chaque nuit en créerait 4 nouvelles dans la page Notion de la démo).
export async function reinitialiserDemo(client) {
  if (!(await estBaseDeDemo(client))) throw new Error("Refusé : cette base contient de vrais comptes, ce n'est pas une base de démonstration.");
  const { rows } = await client.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'base_notion')`);
  if (rows.length) await client.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  await remplirDemo(client);
}

export async function remplirDemo(client, { inclurePistesLocales = false } = {}) {
  const q = (sql, params = []) => client.query(sql, params);
  const maintenant = Date.now();
  const jourA = (jours, heure) => new Date(Math.floor((maintenant + jours * J) / J) * J + heure * H);
  const hash = await hashPassword(MOT_DE_PASSE);
  const id = () => randomUUID();

  let telSeq = 1;
  const telephones = new Map();
  function telDemo() {
    const n = String(telSeq++).padStart(6, "0");
    return `+228 90 ${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 6)}`;
  }
  async function compte(nom, email, role, { verifie = true, telephone = telDemo() } = {}) {
    telephones.set(email, telephone);
    const u = id();
    await q(`INSERT INTO "user"(id,name,email,"emailVerified",role,telephone,"consentementLe","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,now(),now())`, [u, nom, email, verifie, role, telephone]);
    await q(`INSERT INTO account(id,"accountId","providerId","userId",password,"updatedAt") VALUES ($1,$2,'credential',$2,$3,now())`, [id(), u, hash]);
    const statuts = ["etudiant", "emploi", "recherche", "entrepreneur", "eleve"];
    const genres = ["femme", "homme", "femme", "homme", "non_precise"];
    const tranches = ["18_24", "25_30", "18_24", "plus_30", "moins_18"];
    const i = email.length % 5;
    await q(`INSERT INTO passeport(id,"userId","qrToken",genre,"trancheAge",statut,"updatedAt") VALUES ($1,$2,$3,$4,$5,$6,now())`, [id(), u, randomBytes(18).toString("base64url"), genres[i], tranches[i], statuts[i]]);
    return u;
  }

  const admin = await compte("Afi Mensah", "admin@demo.test", "admin_ift");
  const awa = await compte("Awa Kouassi", "awa@demo.test", "responsable");
  const kodjo = await compte("Kodjo Adjovi", "kodjo@demo.test", "responsable");
  const kossi = await compte("Kossi Amegah", "kossi@demo.test", "participant");
  const sena = await compte("Sena Lawson", "sena@demo.test", "partenaire");
  const elom = await compte("Elom Tchalla", "elom@demo.test", "responsable");
  const yawo = await compte("Yawo Kpodar", "yawo@demo.test", "partenaire");
  const prenoms = ["Ama", "Yao", "Akossiwa", "Komlan", "Esi", "Edem", "Mawuli", "Dzifa", "Kafui", "Selom", "Abla", "Kwami", "Enyonam", "Delali", "Yawa", "Koffi", "Mensah", "Elikem", "Atsu", "Sika"];
  const foule = [];
  for (const [i, p] of prenoms.entries()) foule.push(await compte(`${p} ${["Agbeko", "Dossou", "Tetteh", "Ayivi"][i % 4]}`, `${p.toLowerCase()}${i}@demo.test`, "participant", { verifie: i % 3 !== 0 }));

  const salles = [];
  for (const [nom, capacite, eq] of [["Médiathèque", 40, ["Vidéoprojecteur", "Wi-Fi"]], ["Salle de spectacle", 200, ["Sono", "Scène", "Wi-Fi"]], ["Salle de cours 2", 25, ["Tableau blanc", "Wi-Fi"]]]) {
    const s = id();
    await q(`INSERT INTO salle(id,nom,capacite,equipements) VALUES ($1,$2,$3,$4)`, [s, nom, capacite, eq]);
    salles.push({ id: s, capacite });
  }

  async function communaute(nom, slug, description, themes, statut, responsable, contactEmail) {
    const c = id();
    await q(
      `INSERT INTO communaute(id,slug,nom,description,themes,statut,"contactNom","contactEmail","contactTelephone","traiteeLe","traiteePar","updatedAt","candidatureLe","valideeLe")
       VALUES ($1,$2,$3,$4,$5,$6,'Contact',$7,$8,$9,$10,now(), now() - interval '40 days',$11)`,
      [c, slug, nom, description, themes, statut, contactEmail, telephones.get(contactEmail) ?? telDemo(), statut === "candidature" ? null : new Date(maintenant - 30 * J), statut === "candidature" ? null : admin, ["validee", "suspendue"].includes(statut) ? new Date(maintenant - 30 * J) : null],
    );
    if (responsable) await q(`INSERT INTO responsable_communaute("communauteId","userId",principal) VALUES ($1,$2,true)`, [c, responsable]);
    return c;
  }
  const gdg = await communaute("GDG Lomé", "gdg-lome", "Communauté de développeurs et de passionnés des technologies Google à Lomé. Les rendez-vous affichés ici sont fictifs.", ["Mobile", "Cloud", "IA"], "validee", awa, "awa@demo.test");
  const femmes = await communaute("Femmes & Code Togo", "femmes-code-togo", "Initier et accompagner les filles et les femmes vers les métiers du numérique, du premier programme au premier emploi.", ["Web", "Design"], "validee", awa, "awa@demo.test");
  const data = await communaute("Data Lomé", "data-lome", "Communauté data et IA : meetups, études de cas locales et hackathons de données ouvertes.", ["Data", "IA"], "validee", kodjo, "kodjo@demo.test");
  const cyber = await communaute("Cyber Togo", "cyber-togo", "Sécurité informatique pour les étudiants et les PME : CTF, conférences et bonnes pratiques.", ["Cyber"], "validee", elom, "elom@demo.test");
  for (const [c, accent, frequence] of [
    [gdg, "#1E73BE", null],
    [femmes, "#91DAFF", "Deux fois par mois (démo)"],
    [data, "#EEEE22", "Une fois par mois (démo)"],
    [cyber, "#DD3333", "Une fois par mois (démo)"],
  ]) {
    await q(`UPDATE communaute SET "couleurAccent"=$2, frequence=$3 WHERE id=$1`, [c, accent, frequence]);
  }
  await q(`UPDATE communaute SET "modeAdhesion"='validation', "questionsAdhesion"=$2::jsonb WHERE id=$1`, [femmes, JSON.stringify(["Quels sujets aimerais-tu explorer ?", "Qu’attends-tu des rencontres ?"])]);
  await q(`INSERT INTO membre_communaute("userId","communauteId",statut,"rejointLe") VALUES ($1,$2,'membre',now()), ($1,$3,'membre',now())`, [kossi, gdg, data]);
  if (inclurePistesLocales) {
    for (const [nom, slug, description, themes, site] of [
      ["TDEV", "tdev", "Communauté de développeurs et de passionnés du numérique.", ["Web", "IA", "Open source"], "https://ourtdev.com/"],
      ["Python Togo", "python-togo", "Communauté qui organise des rencontres et des formations autour de Python.", ["Python", "Data", "Open source"], "https://pytogo.org/"],
      ["Les Pros de la Tech", "les-pros-de-la-tech", "Communauté qui organise des ateliers et des rencontres tech à Lomé.", ["IA", "Web", "Design"], "https://www.linkedin.com/company/les-pros-de-la-tech/"],
    ]) {
      const email = `${slug}@demo.test`;
      const responsable = await compte(`Compte de démonstration ${slug}`, email, "responsable");
      const c = await communaute(nom, slug, description, themes, "validee", responsable, email);
      await q(`UPDATE communaute SET "siteWeb"=$2 WHERE id=$1`, [c, site]);
    }
  }
  await communaute("Robotique Jeunes", "robotique-jeunes", "Clubs de robotique pour lycéens, avec des compétitions régionales chaque année.", ["Robotique", "Hardware"], "candidature", null, "robot@demo.test");
  await communaute("Makers de Kara", "makers-kara", "Électronique, impression 3D et réparation : un atelier partagé ouvert aux jeunes de Kara, qui veut organiser des sessions à Lomé.", ["Hardware", "Robotique"], "candidature", null, "makers@demo.test");
  await communaute("Design Lomé", "design-lome", "Designers UX et UI de Lomé : revues de portfolio et ateliers de prototypage.", ["Design"], "candidature", null, "design@demo.test");

  const communautes = { gdg, femmes, data, cyber };
  const responsables = { gdg: awa, femmes: awa, data: kodjo, cyber: elom };
  async function evenement(e) {
    const debut = jourA(e.jours, e.heure);
    const fin = new Date(debut.getTime() + (e.duree ?? 3) * H);
    const c = communautes[e.c];
    const demandeur = responsables[e.c];
    const statutDemande = e.quand === "en_attente" ? "en_attente" : "validee";
    const affiche = afficheDemo(e.cle);
    const d = id();
    await q(
      `INSERT INTO demande_salle(id,"communauteId","salleId","demandeurId",debut,fin,titre,description,format,themes,capacite,statut,"traiteePar","traiteeLe",affiche,"updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,now())`,
      [d, c, salles[e.salle].id, demandeur, debut, fin, e.titre, e.description, e.format, e.themes, e.capacite, statutDemande, statutDemande === "en_attente" ? null : admin, statutDemande === "en_attente" ? null : new Date(), affiche],
    );
    if (statutDemande === "en_attente") return null;
    const ev = id();
    const slug = `${e.titre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${debut.toISOString().slice(0, 10)}`;
    await q(
      `INSERT INTO evenement(id,slug,"demandeId","communauteId","salleId",titre,description,format,themes,debut,fin,capacite,affiche,"updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())`,
      [ev, slug, d, c, salles[e.salle].id, e.titre, e.description, e.format, e.themes, debut, fin, e.capacite, affiche],
    );
    return { id: ev, debut, responsable: demandeur, c: e.c, quand: e.quand };
  }
  async function inscrits(e, personnes, statut = "inscrit") {
    for (const p of personnes) await q(`INSERT INTO inscription(id,"evenementId","userId",statut,"confirmeLe","updatedAt") VALUES ($1,$2,$3,$4,now(),now())`, [id(), e, p, statut]);
  }

  const commentaires = [
    "Très clair, et des intervenants disponibles pour les questions.",
    "J'ai enfin compris ce que je n'arrivais pas à apprendre seul.",
    "Un peu court : une deuxième séance serait bienvenue.",
    "Super ambiance, j'ai rencontré mon binôme de projet.",
  ];
  const crees = [];
  for (const [n, e] of EVENEMENTS_DEMO.entries()) {
    const ev = await evenement(e);
    if (!ev) continue;
    crees.push(ev);
    if (e.quand !== "passe") {
      // Kossi (le compte participant) est inscrit aux événements les plus proches.
      const liste = [...(e.jours <= 10 && e.inscrits < e.capacite ? [kossi] : []), ...foule].slice(0, Math.min(e.inscrits, e.capacite));
      await inscrits(ev.id, liste);
      if (e.attente) await inscrits(ev.id, [kossi, foule[foule.length - 1]].slice(0, e.attente), "en_attente");
      continue;
    }
    // Passés : présences, avis et compte rendu.
    const venus = [kossi, ...foule.slice(n % 4, n % 4 + 12 + (n % 3) * 2)];
    await inscrits(ev.id, venus);
    for (const [i, p] of venus.entries()) {
      await q(`INSERT INTO presence(id,"evenementId","userId",mode,"scanneeLe","scanneePar") VALUES ($1,$2,$3,$4,$5,$6)`, [id(), ev.id, p, i % 7 === 6 ? "express" : "qr", ev.debut, ev.responsable]);
      if (i < 8) await q(`INSERT INTO avis(id,"evenementId","userId",note,commentaire,recommande,"updatedAt") VALUES ($1,$2,$3,$4,$5,$6,now())`, [id(), ev.id, p, 3 + ((i + n) % 3), i % 2 ? commentaires[(i + n) % commentaires.length] : null, (i + n) % 5 !== 0]);
    }
    await q(`INSERT INTO compte_rendu(id,"evenementId",contenu,publie,"publieLe","updatedAt") VALUES ($1,$2,$3,true,now(),now())`, [id(), ev.id, `${e.titre} a réuni ${venus.length} personnes. ${e.description} Les participants ont travaillé en petits groupes, puis présenté leurs résultats.`]);
    // Résumé des avis (série 17), tel que l'IA le rédige à partir des avis vérifiés.
    await q(`UPDATE evenement SET "resumeAvis"=$2, "resumeAvisLe"=now(), "resumeAvisNb"=8 WHERE id=$1`, [
      ev.id,
      "Les participants saluent des explications claires et des intervenants disponibles, ainsi qu'une ambiance propice aux rencontres. Plusieurs souhaitent une séance plus longue ou une suite pour approfondir.",
    ]);
  }

  // Série 17 : un avis signalé par l'IA, en attente de la décision de l'IFT (page Modération).
  const passe = crees.find((x) => x.quand === "passe");
  if (passe) {
    await q(`INSERT INTO avis(id,"evenementId","userId",note,commentaire,masque,"signaleIA","motifIA","updatedAt") VALUES ($1,$2,$3,1,$4,true,true,'publicité',now())`, [
      id(),
      passe.id,
      foule[19],
      "Formations pas chères sur mon site, écris-moi au 90 00 00 00 !",
    ]);
  }

  // Suivre une communauté
  for (const [u, c] of [[kossi, gdg], [kossi, data], ...foule.slice(0, 9).map((f, i) => [f, [gdg, femmes, data][i % 3]])]) {
    await q(`INSERT INTO suivi_communaute("userId","communauteId") VALUES ($1,$2) ON CONFLICT DO NOTHING`, [u, c]);
  }

  // Version anglaise relue (série 17)
  await q(`UPDATE communaute SET "descriptionEn"=$2 WHERE id=$1`, [gdg, "A community of developers and Google technology enthusiasts in Lomé. Listings on this demo are fictional."]);

  // Annuaire des intervenants : fiches publiées avec l'accord des personnes, une en attente.
  const intervenants = [
    ["adjoa-gbeassor", "Adjoa Gbeassor", "Développeuse mobile", "Développeuse Flutter depuis cinq ans, Adjoa anime les ateliers mobiles du GDG et accompagne les débutants jusqu'à leur première application publiée.", ["Flutter", "Android", "Mentorat"], gdg, "public"],
    ["kwasi-amouzou", "Kwasi Amouzou", "Data scientist", "Kwasi applique l'apprentissage automatique aux données agricoles et partage des études de cas locales, du nettoyage des données au modèle en production.", ["Data", "IA", "Python"], data, "public"],
    ["afua-kpeglo", "Afua Kpeglo", "Analyste en cybersécurité", "Afua forme étudiants et PME aux bons réflexes de sécurité et organise les CTF de Cyber Togo.", ["Cybersécurité", "CTF"], cyber, "public"],
    ["nana-sossou", "Nana Sossou", "Designer UX", "Nana conçoit des interfaces pour des services publics numériques et anime des revues de maquettes.", ["Design", "UX"], femmes, "en_attente"],
  ];
  for (const [slug, nom, fonction, bio, sujets, c, statut] of intervenants) {
    const iv = id();
    await q(
      `INSERT INTO intervenant(id,slug,nom,fonction,bio,sujets,liens,email,statut,"jetonConsentement","consentementLe","communauteId","creePar","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())`,
      [iv, slug, nom, fonction, bio, sujets, JSON.stringify({ linkedin: `https://www.linkedin.com/in/${slug}-demo` }), `${slug}@demo.test`, statut, randomBytes(24).toString("base64url"), statut === "public" ? new Date() : null, c, admin],
    );
    if (statut !== "public") continue;
    for (const ev of crees.filter((x) => communautes[x.c] === c).slice(0, 3)) {
      await q(`INSERT INTO evenement_intervenant("evenementId","intervenantId") VALUES ($1,$2)`, [ev.id, iv]);
    }
  }

  // Partenaire, opportunités, convention
  const banque = id();
  await q(`INSERT INTO partenaire(id,"userId",nom,secteur,description,statut,"traiteLe","updatedAt") VALUES ($1,$2,'Banque Atlantique Tech','Banque','Programme de soutien aux communautés tech du Togo : matériel, salles et bourses pour les jeunes développeuses.','valide',now(),now())`, [banque, sena]);
  await q(`INSERT INTO partenaire(id,"userId",nom,secteur,description,statut,"updatedAt") VALUES ($1,$2,'Lomé Digital Lab','Incubateur','Incubateur de jeunes entreprises du numérique : accompagnement, bureaux partagés et mise en relation avec des investisseurs.','candidature',now())`, [id(), yawo]);
  for (const [titre, type, jours, themes, partenaire, situations, ciblees] of [
    ["Bourse Femmes du numérique 2027", "bourse", 20, ["Web", "IA"], banque, ["etudiant", "recherche"], [femmes]],
    ["Appel à projets IA pour l'agriculture", "appel_projets", 5, ["IA", "Data"], null, [], []],
    ["Résidence de création numérique", "residence", null, ["Design"], null, [], []],
    ["Concours d'applis mobiles citoyennes", "concours", 45, ["Mobile"], banque, ["etudiant", "eleve"], [gdg]],
    ["Formation certifiante en cybersécurité", "formation", 12, ["Cyber"], null, ["recherche", "emploi"], []],
  ]) {
    await q(`INSERT INTO opportunite(id,slug,titre,type,description,themes,situations,"communautesCiblees","dateLimite","publieePar","partenaireId","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now())`, [id(), titre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-"), titre, type, `${titre} : conditions, calendrier et dossier à déposer. Ouvert aux jeunes de 18 à 30 ans résidant au Togo.`, themes, situations, ciblees, jours === null ? null : jourA(jours, 0), admin, partenaire]);
  }
  await q(`INSERT INTO convention(id,"communauteId",objet,"dateEffet","dateEcheance",statut,"updatedAt") VALUES ($1,$2,'Accueil des ateliers mensuels et visibilité IFT',$3,$4,'active',now())`, [id(), gdg, jourA(-320, 0), jourA(40, 0)]);
  console.log("Données de démonstration créées.");
}
