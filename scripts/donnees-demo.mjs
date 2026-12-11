// Données de démonstration, partagées par la démo locale (scripts/demo.mjs), le build du site de
// démonstration en ligne (scripts/migrer.mjs) et sa remise à zéro nocturne (/api/demo/reinitialiser).
// Toutes les dates sont relatives au moment du remplissage : l'agenda reste toujours « à venir ».
//
// Comptes (mot de passe commun MOT_DE_PASSE_DEMO) :
//   admin@demo.test (admin IFT) · awa@demo.test (responsable) · kodjo@demo.test (responsable)
//   kossi@demo.test (participant) · sena@demo.test (partenaire validé)
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";

export const MOT_DE_PASSE_DEMO = "agora-demo-2026";
const MOT_DE_PASSE = MOT_DE_PASSE_DEMO;
const H = 3600_000;
const J = 24 * H;

// Garde-fou : on ne vide une base que si elle est vide ou si c'est déjà une base de démonstration
// (le compte admin@demo.test existe). Une base de production n'a jamais ce compte.
export async function estBaseDeDemo(client) {
  const { rows } = await client.query(`SELECT count(*)::int AS n, count(*) FILTER (WHERE email = 'admin@demo.test')::int AS demo FROM "user"`);
  return rows[0].n === 0 || rows[0].demo > 0;
}

// Vide toutes les tables (sauf l'historique des migrations), puis remplit.
export async function reinitialiserDemo(client) {
  if (!(await estBaseDeDemo(client))) throw new Error("Refusé : cette base contient de vrais comptes, ce n'est pas une base de démonstration.");
  const { rows } = await client.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`);
  if (rows.length) await client.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  await remplirDemo(client);
}

export async function remplirDemo(client) {
  const q = (sql, params = []) => client.query(sql, params);
  const maintenant = Date.now();
  const jourA = (jours, heure) => new Date(Math.floor((maintenant + jours * J) / J) * J + heure * H);
  const hash = await hashPassword(MOT_DE_PASSE);
  const id = () => randomUUID();

  async function compte(nom, email, role, { verifie = true, telephone = "+228 90 12 34 56" } = {}) {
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
      `INSERT INTO communaute(id,slug,nom,description,themes,statut,"contactNom","contactEmail","contactTelephone","traiteeLe","traiteePar","updatedAt","candidatureLe")
       VALUES ($1,$2,$3,$4,$5,$6,'Contact',$7,'+228 90 00 00 00',$8,$9,now(), now() - interval '40 days')`,
      [c, slug, nom, description, themes, statut, contactEmail, statut === "candidature" ? null : new Date(maintenant - 30 * J), statut === "candidature" ? null : admin],
    );
    if (responsable) await q(`INSERT INTO responsable_communaute("communauteId","userId",principal) VALUES ($1,$2,true)`, [c, responsable]);
    return c;
  }
  const gdg = await communaute("GDG Lomé", "gdg-lome", "Les développeurs Google de Lomé : ateliers Android, Flutter, cloud et IA, un samedi sur deux à l'IFT.", ["Mobile", "Cloud", "IA"], "validee", awa, "awa@demo.test");
  const femmes = await communaute("Femmes & Code Togo", "femmes-code-togo", "Initier et accompagner les filles et les femmes vers les métiers du numérique, du premier programme au premier emploi.", ["Web", "Design"], "validee", awa, "awa@demo.test");
  const data = await communaute("Data Lomé", "data-lome", "Communauté data et IA : meetups, études de cas locales et hackathons de données ouvertes.", ["Data", "IA"], "validee", kodjo, "kodjo@demo.test");
  await communaute("Cyber Togo", "cyber-togo", "Sécurité informatique pour les étudiants et les PME : CTF, conférences et bonnes pratiques.", ["Cyber"], "validee", null, "cyber@demo.test");
  await communaute("Robotique Jeunes", "robotique-jeunes", "Clubs de robotique pour lycéens, avec des compétitions régionales chaque année.", ["Robotique", "Hardware"], "candidature", null, "robot@demo.test");
  await communaute("Design Lomé", "design-lome", "Designers UX et UI de Lomé : revues de portfolio et ateliers de prototypage.", ["Design"], "candidature", null, "design@demo.test");

  async function evenement({ communaute: c, salle, demandeur, jours, heure, duree = 3, titre, format, themes, capacite, statutDemande = "validee", publier = true }) {
    const debut = jourA(jours, heure);
    const fin = new Date(debut.getTime() + duree * H);
    const d = id();
    await q(
      `INSERT INTO demande_salle(id,"communauteId","salleId","demandeurId",debut,fin,titre,description,format,themes,capacite,statut,"traiteePar","traiteeLe","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,now())`,
      [d, c, salle.id, demandeur, debut, fin, titre, `${titre} : programme détaillé, intervenants de la communauté, échanges et réseautage. Apportez votre ordinateur si vous en avez un.`, format, themes, capacite, statutDemande, statutDemande === "en_attente" ? null : admin, statutDemande === "en_attente" ? null : new Date()],
    );
    if (!publier) return { demande: d };
    const e = id();
    const slug = `${titre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${debut.toISOString().slice(0, 10)}`;
    await q(
      `INSERT INTO evenement(id,slug,"demandeId","communauteId","salleId",titre,description,format,themes,debut,fin,capacite,"updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now())`,
      [e, slug, d, c, salle.id, titre, `${titre} : programme détaillé, intervenants de la communauté, échanges et réseautage. Apportez votre ordinateur si vous en avez un.`, format, themes, debut, fin, capacite],
    );
    return { id: e, demande: d, debut, fin };
  }
  async function inscrits(e, personnes, statut = "inscrit") {
    for (const p of personnes) await q(`INSERT INTO inscription(id,"evenementId","userId",statut,"confirmeLe","updatedAt") VALUES ($1,$2,$3,$4,now(),now())`, [id(), e, p, statut]);
  }

  // À venir
  const atelier = await evenement({ communaute: gdg, salle: salles[0], demandeur: awa, jours: 3, heure: 14, titre: "Atelier Flutter pour débuter", format: "Atelier", themes: ["Mobile"], capacite: 30 });
  await inscrits(atelier.id, [kossi, ...foule.slice(0, 17)]);
  const plein = await evenement({ communaute: femmes, salle: salles[2], demandeur: awa, jours: 6, heure: 9, titre: "Mon premier site web", format: "Formation", themes: ["Web"], capacite: 12 });
  await inscrits(plein.id, foule.slice(0, 12));
  await inscrits(plein.id, [kossi, foule[12]], "en_attente");
  const meetup = await evenement({ communaute: data, salle: salles[1], demandeur: kodjo, jours: 10, heure: 17, titre: "Meetup IA et langues africaines", format: "Meetup", themes: ["IA", "Data"], capacite: 150 });
  await inscrits(meetup.id, foule.slice(3, 9));
  await evenement({ communaute: gdg, salle: salles[0], demandeur: awa, jours: 17, heure: 14, titre: "Cloud : déployer son API", format: "Atelier", themes: ["Cloud"], capacite: 35 });
  // Aujourd'hui (check-in ouvert)
  const jourJ = await evenement({ communaute: gdg, salle: salles[2], demandeur: awa, jours: 0, heure: 18, duree: 2, titre: "Soirée projets étudiants", format: "Meetup", themes: ["Web", "Mobile"], capacite: 25 });
  await inscrits(jourJ.id, [kossi, ...foule.slice(0, 10)]);
  // Passés, avec présences, avis et compte rendu
  for (const [jours, titre, c, resp, salle] of [[-12, "Hackathon données ouvertes", data, kodjo, salles[1]], [-25, "Atelier Figma pour développeurs", femmes, awa, salles[0]], [-40, "Introduction à Kotlin", gdg, awa, salles[0]]]) {
    const e = await evenement({ communaute: c, salle, demandeur: resp, jours, heure: 10, titre, format: "Atelier", themes: ["Web"], capacite: 40 });
    const venus = [kossi, ...foule.slice(0, 14)];
    await inscrits(e.id, venus);
    for (const [i, p] of venus.entries()) {
      await q(`INSERT INTO presence(id,"evenementId","userId",mode,"scanneeLe","scanneePar") VALUES ($1,$2,$3,$4,$5,$6)`, [id(), e.id, p, i % 7 === 6 ? "express" : "qr", e.debut, resp]);
      if (i < 8) await q(`INSERT INTO avis(id,"evenementId","userId",note,commentaire,recommande,"updatedAt") VALUES ($1,$2,$3,$4,$5,true,now())`, [id(), e.id, p, 3 + (i % 3), i % 2 ? "Très clair, et des intervenants disponibles pour les questions." : null]);
    }
    await q(`INSERT INTO compte_rendu(id,"evenementId",contenu,publie,"publieLe","updatedAt") VALUES ($1,$2,$3,true,now(),now())`, [id(), e.id, `${titre} a réuni ${venus.length} personnes. Les participants ont travaillé en petits groupes, puis présenté leurs résultats. Les supports sont disponibles ci-dessous.`]);
  }
  // Demandes à traiter par l'IFT (une en conflit avec l'atelier Flutter)
  await evenement({ communaute: femmes, salle: salles[0], demandeur: awa, jours: 3, heure: 15, titre: "Atelier accessibilité web", format: "Atelier", themes: ["Web", "Design"], capacite: 20, statutDemande: "en_attente", publier: false });
  await evenement({ communaute: data, salle: salles[2], demandeur: kodjo, jours: 21, heure: 9, titre: "Python pour l'analyse de données", format: "Formation", themes: ["Data"], capacite: 20, statutDemande: "en_attente", publier: false });

  // Partenaire, opportunités, convention
  await q(`INSERT INTO partenaire(id,"userId",nom,secteur,description,statut,"traiteLe","updatedAt") VALUES ($1,$2,'Banque Atlantique Tech','Banque','Programme de soutien aux communautés tech du Togo : matériel, salles et bourses pour les jeunes développeuses.','valide',now(),now())`, [id(), sena]);
  for (const [titre, type, jours] of [["Bourse Femmes du numérique 2027", "bourse", 20], ["Appel à projets IA pour l'agriculture", "appel_projets", 5], ["Résidence de création numérique", "residence", null]]) {
    await q(`INSERT INTO opportunite(id,slug,titre,type,description,themes,"dateLimite","publieePar","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now())`, [id(), titre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-"), titre, type, `${titre} : conditions, calendrier et dossier à déposer. Ouvert aux jeunes de 18 à 30 ans résidant au Togo.`, ["IA"], jours === null ? null : jourA(jours, 0), admin]);
  }
  await q(`INSERT INTO convention(id,"communauteId",objet,"dateEffet","dateEcheance",statut,"updatedAt") VALUES ($1,$2,'Accueil des ateliers mensuels et visibilité IFT',$3,$4,'active',now())`, [id(), gdg, jourA(-320, 0), jourA(40, 0)]);
  console.log("Données de démonstration créées.");
}
