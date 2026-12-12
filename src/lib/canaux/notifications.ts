import "server-only";
import { db } from "@/lib/db";
import { deposerEtEnvoyer, envoyerDirect, PRIORITE, type Message } from "@/lib/canaux/envoi";
import { creerJeton } from "@/lib/canaux/jetons";
import { jourLong, numeroDemande, plage } from "@/lib/evenements";
import { origineSite } from "@/lib/site";

// Les notifications de la série 14. Chacune a une clé unique : rejouer une action n'envoie rien de plus.
// Une erreur d'envoi ne doit jamais faire échouer l'action de la personne : tout est rattrapé ici.

const prenom = (nom: string) => nom.split(" ")[0];

async function sansErreur(f: () => Promise<unknown>) {
  try {
    await f();
  } catch (e) {
    console.error("Notification :", e);
  }
}

async function evenement(id: string) {
  return db.evenement.findUnique({
    where: { id },
    select: { id: true, slug: true, titre: true, debut: true, fin: true, salle: { select: { nom: true } }, communaute: { select: { nom: true } } },
  });
}
type Ev = NonNullable<Awaited<ReturnType<typeof evenement>>>;
const quand = (ev: Ev) => `${jourLong(ev.debut)}, ${plage(ev.debut, ev.fin)}${ev.salle ? `, ${ev.salle.nom}` : ""}, Institut français du Togo`;
const lienEv = (ev: Ev) => `${origineSite()}/evenements/${ev.slug}`;

// ─── Participants ───────────────────────────────────────────────────────────
export function notifierInscription(userId: string, evenementId: string, statut: "inscrit" | "en_attente") {
  return sansErreur(async () => {
    const [ev, u, ins] = await Promise.all([
      evenement(evenementId),
      db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
      db.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } }, select: { id: true, createdAt: true } }),
    ]);
    if (!ev || !u || !ins) return;
    const attente = statut === "en_attente";
    await deposerEtEnvoyer([
      {
        // Une nouvelle inscription après annulation repart avec un nouvel horodatage : nouveau message.
        cle: `inscription:${ins.id}:${statut}:${ins.createdAt.getTime()}`,
        destinataire: u.email,
        contenu: {
          sujet: attente ? `Liste d'attente : ${ev.titre}` : `Inscription confirmée : ${ev.titre}`,
          titre: attente ? "Tu es sur la liste d'attente" : "C'est noté, ta place est réservée",
          paragraphes: [
            `Bonjour ${prenom(u.name)},`,
            attente
              ? `L'événement « ${ev.titre} » (${ev.communaute.nom}) est complet. Tu es sur la liste d'attente : si une place se libère, elle est pour toi et tu reçois un email.`
              : `Tu es inscrit·e à « ${ev.titre} », organisé par ${ev.communaute.nom}.`,
            quand(ev),
            attente ? "" : "Deux jours avant, nous te demanderons de confirmer ta venue. Ton QR code d'entrée est dans ton espace.",
          ].filter(Boolean),
          bouton: { texte: "Voir l'événement", url: lienEv(ev) },
        },
      },
    ]);
  });
}

export function notifierPromotion(userId: string, evenementId: string) {
  return sansErreur(async () => {
    const [ev, u, ins] = await Promise.all([
      evenement(evenementId),
      db.user.findUnique({ where: { id: userId }, select: { name: true, email: true } }),
      db.inscription.findUnique({ where: { evenementId_userId: { evenementId, userId } }, select: { id: true, createdAt: true } }),
    ]);
    if (!ev || !u || !ins) return;
    await deposerEtEnvoyer([
      {
        cle: `promotion:${ins.id}:${ins.createdAt.getTime()}`,
        priorite: PRIORITE.critique,
        destinataire: u.email,
        contenu: {
          sujet: `Une place s'est libérée : ${ev.titre}`,
          titre: "Bonne nouvelle, une place s'est libérée",
          paragraphes: [`Bonjour ${prenom(u.name)},`, `Tu passes de la liste d'attente à la liste des inscrits pour « ${ev.titre} ».`, quand(ev), "Si tu ne peux plus venir, libère ta place depuis la page de l'événement : quelqu'un d'autre en profitera."],
          bouton: { texte: "Voir l'événement", url: lienEv(ev) },
        },
      },
    ]);
  });
}

// Annulation : inscrits et liste d'attente sont prévenus.
export function notifierAnnulation(evenementId: string) {
  return sansErreur(async () => {
    const ev = await evenement(evenementId);
    if (!ev) return;
    const ins = await db.inscription.findMany({
      where: { evenementId, statut: { in: ["inscrit", "en_attente"] } },
      select: { user: { select: { id: true, name: true, email: true } } },
    });
    await deposerEtEnvoyer(
      ins.map(({ user: u }) => ({
        cle: `annulation:${ev.id}:${u.id}`,
        priorite: PRIORITE.critique,
        destinataire: u.email,
        contenu: {
          sujet: `Annulé : ${ev.titre}`,
          titre: "Événement annulé",
          paragraphes: [`Bonjour ${prenom(u.name)},`, `L'événement « ${ev.titre} » (${ev.communaute.nom}), prévu le ${jourLong(ev.debut)}, est annulé. Nous sommes désolés.`, "Retrouve les prochains rendez-vous dans l'agenda."],
          bouton: { texte: "Voir l'agenda", url: `${origineSite()}/agenda` },
        },
      })),
    );
  });
}

// Annulation d'un événement publié : inscrits, liste d'attente et (si l'IFT annule) organisateurs.
export async function notifierAnnulationParSlug(slug: string, prevenirOrganisateurs: boolean) {
  const ev = await db.evenement.findUnique({ where: { slug }, select: { id: true } });
  if (!ev) return;
  await notifierAnnulation(ev.id);
  if (prevenirOrganisateurs) await notifierAnnulationAuxOrganisateurs(ev.id);
}

// Changement d'horaire d'un événement : inscrits et liste d'attente prévenus.
export function notifierChangementHoraire(evenementId: string) {
  return sansErreur(async () => {
    const ev = await evenement(evenementId);
    if (!ev) return;
    const ins = await db.inscription.findMany({ where: { evenementId, statut: { in: ["inscrit", "en_attente"] } }, select: { user: { select: { id: true, name: true, email: true } } } });
    await deposerEtEnvoyer(
      ins.map(({ user: u }) => ({
        cle: `horaire:${ev.id}:${u.id}:${ev.debut.getTime()}`,
        priorite: PRIORITE.critique,
        destinataire: u.email,
        contenu: {
          sujet: `Nouvel horaire : ${ev.titre}`,
          titre: "L'horaire a changé",
          paragraphes: [`Bonjour ${prenom(u.name)},`, `« ${ev.titre} » (${ev.communaute.nom}) change d'horaire. Nouveau rendez-vous :`, quand(ev), "Si tu ne peux plus venir, libère ta place depuis la page de l'événement."],
          bouton: { texte: "Voir l'événement", url: lienEv(ev) },
        },
      })),
    );
  });
}

// Message libre de l'organisateur aux inscrits (et à la liste d'attente si demandé).
export async function envoyerMessageAuxInscrits(evenementId: string, auteur: string, message: { sujet: string; texte: string; attente: boolean }) {
  const ev = await evenement(evenementId);
  if (!ev) return 0;
  const ins = await db.inscription.findMany({
    where: { evenementId, statut: { in: message.attente ? ["inscrit", "en_attente"] : ["inscrit"] } },
    select: { user: { select: { id: true, name: true, email: true } } },
  });
  const moment = Date.now();
  return deposerEtEnvoyer(
    ins.map(({ user: u }) => ({
      cle: `message:${ev.id}:${u.id}:${moment}`,
      priorite: PRIORITE.critique,
      destinataire: u.email,
      contenu: {
        sujet: `${ev.titre} : ${message.sujet}`,
        titre: message.sujet,
        paragraphes: [`Bonjour ${prenom(u.name)},`, ...message.texte.split(/\n{2,}/), `${auteur}, pour ${ev.communaute.nom}`],
        bouton: { texte: "Voir l'événement", url: lienEv(ev) },
        piedDePage: `Message envoyé aux inscrits de « ${ev.titre} » par l'organisateur, via Agora Tech.`,
      },
    })),
  );
}

// ─── Organisateurs ──────────────────────────────────────────────────────────
async function responsables(communauteId: string) {
  const r = await db.responsableCommunaute.findMany({ where: { communauteId }, select: { user: { select: { id: true, name: true, email: true } } } });
  return r.map((x) => x.user);
}

export function notifierDecisionDemande(demandeId: string, decision: "validee" | "refusee" | "contre_proposition") {
  return sansErreur(async () => {
    const d = await db.demandeSalle.findUnique({
      where: { id: demandeId },
      select: { id: true, numero: true, titre: true, debut: true, fin: true, contreDebut: true, contreFin: true, motif: true, communauteId: true, evenement: { select: { slug: true } } },
    });
    if (!d) return;
    const lien = `${origineSite()}/communaute/demandes/${d.numero}`;
    const textes = {
      validee: {
        sujet: `Demande ${numeroDemande(d.numero)} validée : ${d.titre}`,
        titre: "Votre demande est validée",
        corps: [`La salle est réservée et l'événement « ${d.titre} » est publié dans l'agenda.`, `${jourLong(d.debut)}, ${plage(d.debut, d.fin)}.`],
      },
      refusee: {
        sujet: `Demande ${numeroDemande(d.numero)} refusée : ${d.titre}`,
        titre: "Votre demande n'a pas pu être acceptée",
        corps: [`L'IFT n'a pas pu accepter la demande « ${d.titre} ».`, d.motif ? `Motif : ${d.motif}` : ""],
      },
      contre_proposition: {
        sujet: `Autre créneau proposé : ${d.titre}`,
        titre: "L'IFT vous propose un autre créneau",
        corps: [
          `Le créneau demandé pour « ${d.titre} » n'est pas disponible.`,
          d.contreDebut && d.contreFin ? `Créneau proposé : ${jourLong(d.contreDebut)}, ${plage(d.contreDebut, d.contreFin)}.` : "",
          d.motif ? `Message de l'IFT : ${d.motif}` : "",
          "Acceptez ou refusez depuis le suivi de la demande.",
        ],
      },
    }[decision];
    await deposerEtEnvoyer(
      (await responsables(d.communauteId)).map((u) => ({
        cle: `demande:${d.id}:${decision}:${u.id}:${(d.contreDebut ?? d.debut).getTime()}`,
        destinataire: u.email,
        contenu: { sujet: textes.sujet, titre: textes.titre, paragraphes: [`Bonjour ${prenom(u.name)},`, ...textes.corps.filter(Boolean)], bouton: { texte: "Voir la demande", url: lien } },
      })),
    );
  });
}

export function notifierAnnulationAuxOrganisateurs(evenementId: string) {
  return sansErreur(async () => {
    const ev = await db.evenement.findUnique({ where: { id: evenementId }, select: { id: true, titre: true, debut: true, communauteId: true } });
    if (!ev) return;
    await deposerEtEnvoyer(
      (await responsables(ev.communauteId)).map((u) => ({
        cle: `annulation-orga:${ev.id}:${u.id}`,
        priorite: PRIORITE.critique,
        destinataire: u.email,
        contenu: {
          sujet: `Événement annulé : ${ev.titre}`,
          titre: "Événement annulé",
          paragraphes: [`Bonjour ${prenom(u.name)},`, `L'événement « ${ev.titre} » du ${jourLong(ev.debut)} est annulé. Les inscrits ont été prévenus par email.`],
          bouton: { texte: "Mon espace communauté", url: `${origineSite()}/communaute` },
        },
      })),
    );
  });
}

// Décision de l'IFT sur une candidature : le contact déclaré est prévenu (il n'a souvent pas encore de compte).
export function notifierDecisionCommunaute(communauteId: string, decision: "validee" | "refusee") {
  return sansErreur(async () => {
    const c = await db.communaute.findUnique({ where: { id: communauteId }, select: { id: true, nom: true, slug: true, contactNom: true, contactEmail: true, motifRefus: true, responsables: { select: { userId: true } } } });
    if (!c) return;
    const origine = origineSite();
    const contenu =
      decision === "validee"
        ? {
            sujet: `${c.nom} est sur Agora Tech`,
            titre: "Votre communauté est validée",
            paragraphes: [
              `Bonjour ${prenom(c.contactNom)},`,
              `L'Institut français du Togo a validé « ${c.nom} ». Sa page publique est en ligne et vous pouvez réserver les salles de l'IFT pour vos événements.`,
              c.responsables.length > 0
                ? "Votre compte est déjà relié à la communauté : connectez-vous pour gérer sa page."
                : `Dernière étape : créez votre passeport avec cette adresse email (${c.contactEmail}), puis confirmez-la avec le lien reçu. Votre compte sera relié automatiquement à la communauté.`,
            ],
            bouton: c.responsables.length > 0 ? { texte: "Gérer ma communauté", url: `${origine}/communaute` } : { texte: "Créer mon passeport", url: `${origine}/inscription` },
            boutonSecondaire: { texte: "Voir la page publique", url: `${origine}/communautes/${c.slug}` },
          }
        : {
            sujet: `Votre candidature : ${c.nom}`,
            titre: "Candidature non retenue",
            paragraphes: [
              `Bonjour ${prenom(c.contactNom)},`,
              `L'Institut français du Togo n'a pas retenu la candidature de « ${c.nom} » pour le moment.`,
              c.motifRefus ? `Motif : ${c.motifRefus}` : "",
              "Vous pouvez répondre à cet email ou contacter l'IFT pour en parler.",
            ].filter(Boolean),
          };
    await deposerEtEnvoyer([{ cle: `communaute:${c.id}:${decision}:${Date.now()}`, destinataire: c.contactEmail, contenu }]);
  });
}

// ─── IFT ────────────────────────────────────────────────────────────────────
export async function messagesAdmins(cle: string, contenu: Omit<Message["contenu"], "paragraphes"> & { paragraphes: string[] }): Promise<Message[]> {
  const admins = await db.user.findMany({ where: { role: "admin_ift" }, select: { id: true, email: true } });
  return admins.map((a) => ({ cle: `${cle}:${a.id}`, destinataire: a.email, contenu }));
}

export function notifierCandidature(nom: string) {
  return sansErreur(async () => {
    await deposerEtEnvoyer(
      await messagesAdmins(`candidature:${nom}:${Date.now()}`, {
        sujet: `Nouvelle candidature : ${nom}`,
        titre: "Nouvelle communauté candidate",
        paragraphes: [`La communauté « ${nom} » demande à rejoindre Agora Tech.`],
        bouton: { texte: "Examiner", url: `${origineSite()}/admin/communautes` },
      }),
    );
  });
}

export function notifierNouvelleDemande(demandeId: string) {
  return sansErreur(async () => {
    const d = await db.demandeSalle.findUnique({ where: { id: demandeId }, select: { id: true, numero: true, titre: true, debut: true, fin: true, communaute: { select: { nom: true } } } });
    if (!d) return;
    await deposerEtEnvoyer(
      await messagesAdmins(`nouvelle-demande:${d.id}`, {
        sujet: `Demande de salle ${numeroDemande(d.numero)} : ${d.titre}`,
        titre: "Nouvelle demande de salle",
        paragraphes: [`${d.communaute.nom} demande une salle pour « ${d.titre} ».`, `${jourLong(d.debut)}, ${plage(d.debut, d.fin)}.`],
        bouton: { texte: "Traiter la demande", url: `${origineSite()}/admin/demandes/${d.numero}` },
      }),
    );
  });
}

// Réponse du responsable à une contre-proposition : l'IFT est prévenu dans les deux cas.
export function notifierReponseContreProposition(demandeId: string, acceptee: boolean, message?: string) {
  return sansErreur(async () => {
    const d = await db.demandeSalle.findUnique({ where: { id: demandeId }, select: { id: true, numero: true, titre: true, communaute: { select: { nom: true } } } });
    if (!d) return;
    await deposerEtEnvoyer(
      await messagesAdmins(`contre-proposition:${d.id}:${acceptee ? "acceptee" : "a-revoir"}:${Date.now()}`, {
        sujet: acceptee ? `Créneau accepté : ${d.titre}` : `Demande à réexaminer : ${d.titre}`,
        titre: acceptee ? "Contre-proposition acceptée" : "Contre-proposition impossible",
        paragraphes: acceptee
          ? [`${d.communaute.nom} accepte le créneau proposé pour « ${d.titre} ». L'événement est publié.`]
          : [`${d.communaute.nom} a voulu accepter le créneau proposé pour « ${d.titre} », mais il n'est plus disponible.`, message ?? "", "La demande est revenue en attente."].filter(Boolean),
        bouton: { texte: "Voir la demande", url: `${origineSite()}/admin/demandes/${d.numero}` },
      }),
    );
  });
}

// ─── Abonnés d'une communauté : nouvel événement publié ─────────────────────
// Priorité « lettre » : ces emails ne peuvent jamais consommer la réserve des messages critiques.
export function notifierSuiveurs(slug: string) {
  return sansErreur(async () => {
    const ev = await db.evenement.findUnique({
      where: { slug },
      select: { id: true, slug: true, titre: true, debut: true, fin: true, statut: true, salle: { select: { nom: true } }, communaute: { select: { id: true, nom: true, slug: true } } },
    });
    if (!ev || ev.statut !== "publie" || ev.debut.getTime() < Date.now()) return;
    const suiveurs = await db.suiviCommunaute.findMany({
      where: { communauteId: ev.communaute.id, user: { emailVerified: true } },
      select: { user: { select: { id: true, name: true, email: true } } },
    });
    if (!suiveurs.length) return;
    await deposerEtEnvoyer(
      suiveurs.map(({ user: u }) => ({
        cle: `suivi:${ev.id}:${u.id}`,
        priorite: PRIORITE.lettre,
        destinataire: u.email,
        contenu: {
          sujet: `${ev.communaute.nom} : ${ev.titre}`,
          titre: `Nouvel événement de ${ev.communaute.nom}`,
          paragraphes: [
            `Bonjour ${prenom(u.name)},`,
            `${ev.communaute.nom}, que tu suis, vient de publier « ${ev.titre} ».`,
            quand(ev),
            `Tu reçois cet email parce que tu suis cette communauté. Pour ne plus le recevoir : ${origineSite()}/communautes/${ev.communaute.slug} (bouton « Tu suis cette communauté »).`,
          ],
          bouton: { texte: "Voir et s'inscrire", url: lienEv(ev) },
        },
      })),
    );
  });
}

// ─── Annuaire des intervenants : demande d'accord (lien personnel, envoi direct) ─
export function demanderConsentementIntervenant(i: { id: string; nom: string; email: string }, jeton: string, demandeur: string) {
  return envoyerDirect(
    i.email,
    {
      sujet: "Ta fiche dans l'annuaire des intervenants d'Agora Tech",
      titre: "Ton accord avant toute publication",
      paragraphes: [
        `Bonjour ${prenom(i.nom)},`,
        `${demandeur} propose de te présenter dans l'annuaire des intervenants d'Agora Tech, le portail des communautés tech de l'Institut français du Togo.`,
        "Rien n'est publié sans ton accord. Le lien ci-dessous te montre la fiche telle qu'elle apparaîtrait : tu peux l'accepter ou la refuser.",
        "Garde cet email : le même lien te permet de retirer ta fiche à tout moment. Ton adresse email n'est jamais affichée.",
      ],
      bouton: { texte: "Voir ma fiche et répondre", url: `${origineSite()}/intervenants/accord/${jeton}` },
    },
    `intervenant:${i.id}:${Date.now()}`,
  );
}

// ─── Compte : liens personnels (envoi direct, jamais conservés) ─────────────
export const DUREE_LIEN_MOT_DE_PASSE_H = 1;

export function envoyerLienMotDePasse(u: { id: string; name: string; email: string }, jeton: string) {
  return envoyerDirect(
    u.email,
    {
      sujet: "Agora Tech : choisis ton mot de passe",
      titre: "Choisis ton mot de passe",
      paragraphes: [
        `Bonjour ${prenom(u.name)},`,
        `Quelqu'un (sans doute toi) a demandé à choisir un nouveau mot de passe pour ton passeport Agora Tech. Le lien est valable ${DUREE_LIEN_MOT_DE_PASSE_H} heure.`,
        "Si ce n'est pas toi, ignore cet email : ton mot de passe actuel reste valable.",
      ],
      bouton: { texte: "Choisir mon mot de passe", url: `${origineSite()}/nouveau-mot-de-passe?jeton=${encodeURIComponent(jeton)}` },
    },
    `mot-de-passe:${u.id}:${Date.now()}`,
  );
}

export function envoyerLienVerification(u: { id: string; name: string; email: string }, url: string) {
  return envoyerDirect(
    u.email,
    {
      sujet: "Agora Tech : confirme ton adresse email",
      titre: "Confirme ton adresse email",
      paragraphes: [
        `Bonjour ${prenom(u.name)},`,
        "Un clic suffit pour confirmer que cette adresse est bien la tienne. Ton passeport fonctionne déjà ; la confirmation permet en plus de te relier à ta communauté et de te connecter avec Google.",
      ],
      bouton: { texte: "Confirmer mon email", url },
    },
    `verification:${u.id}:${Date.now()}`,
  );
}

// Passeport express créé à l'entrée : la personne n'a pas de mot de passe, on lui dit comment en choisir un.
export function notifierPasseportExpress(userId: string) {
  return sansErreur(async () => {
    const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
    if (!u) return;
    await deposerEtEnvoyer([
      {
        cle: `passeport-express:${u.id}`,
        destinataire: u.email,
        contenu: {
          sujet: "Ton passeport Agora Tech est créé",
          titre: "Bienvenue sur Agora Tech",
          paragraphes: [
            `Bonjour ${prenom(u.name)},`,
            "Ton passeport a été créé à l'entrée de l'événement et ta présence est enregistrée.",
            "Pour retrouver ton QR code, tes attestations et donner ton avis, choisis ton mot de passe avec cette adresse email.",
          ],
          bouton: { texte: "Choisir mon mot de passe", url: `${origineSite()}/mot-de-passe-oublie` },
        },
      },
    ]);
  });
}

// ─── Lien de confirmation J-2 ───────────────────────────────────────────────
export const lienConfirmation = (inscriptionId: string) => `${origineSite()}/confirmer/${creerJeton("confirmer", inscriptionId)}`;
export const lienDesabonnement = (userId: string) => `${origineSite()}/desabonner/${creerJeton("desabonner", userId)}`;
// Adresse appelée directement par la messagerie (POST, sans page) : en-tête List-Unsubscribe.
export const lienDesabonnementUnClic = (userId: string) => `${origineSite()}/api/desabonner/${creerJeton("desabonner", userId)}`;
