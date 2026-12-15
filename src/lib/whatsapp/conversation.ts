// Dialogue d'une demande de salle par WhatsApp. Aucun accès à la base : le site charge le contexte
// (compte reconnu par le numéro, salles ouvertes) et enregistre ensuite ce que cette fonction décide.

export const DUREE_CONVERSATION_MS = 2 * 3600_000;

export const ETAPES_WHATSAPP = [
  "nom",
  "email",
  "titre",
  "date",
  "debut",
  "fin",
  "salle",
  "format",
  "themes",
  "description",
  "capacite",
  "confirmation",
  "envoi",
] as const;

export type EtapeWhatsapp = (typeof ETAPES_WHATSAPP)[number];

export type BrouillonWhatsapp = {
  communauteId?: string;
  titre?: string;
  date?: string;
  debut?: string;
  fin?: string;
  salleId?: string;
  format?: string;
  themes?: string[];
  description?: string;
  capacite?: number;
};

export type EtatWhatsapp = {
  etape: EtapeWhatsapp;
  userId?: string;
  brouillon: BrouillonWhatsapp;
  depuis: number;
};

export type CommunauteWhatsapp = { id: string; nom: string; themes: string[] };
export type SalleWhatsapp = { id: string; nom: string; capacite: number };

export type ContexteWhatsapp = {
  maintenant: number;
  ambigu: boolean;
  gerant: null | {
    userId: string;
    prenom: string;
    email: string;
    communautes: CommunauteWhatsapp[];
  };
  salles: SalleWhatsapp[];
  formats: readonly string[];
  themes: readonly string[];
};

export type DemandeWhatsapp = {
  userId: string;
  communauteId: string;
  salleId: string;
  debut: string;
  fin: string;
  titre: string;
  format: string;
  themes: string[];
  description: string;
  capacite: number;
};

export type ResultatWhatsapp = {
  etat: EtatWhatsapp | null;
  reponses: string[];
  creer?: DemandeWhatsapp;
};

const MSG_INCONNU =
  "Ce numéro WhatsApp n'est pas celui d'une gestionnaire sur Agora Tech. Ouvre ton passeport sur le site, enregistre ce numéro, puis réécris-moi. Tu peux aussi réserver une salle depuis ton espace communauté.";

const MSG_AMBIGU =
  "Ce numéro est enregistré sur plusieurs comptes. La demande par WhatsApp est refusée dans ce cas. Réserve depuis le site, ou demande à l'IFT de ne garder ce téléphone que sur un seul compte.";

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export function normNom(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Huit derniers chiffres : un passeport « 90 12 34 56 » et un WhatsApp « 22890123456 » se correspondent.
export function memesTelephones(a: string | null | undefined, b: string | null | undefined) {
  const da = (a ?? "").replace(/\D/g, "");
  const db = (b ?? "").replace(/\D/g, "");
  if (da.length < 8 || db.length < 8) return false;
  return da === db || da.slice(-8) === db.slice(-8);
}

export function nomProche(nom: string, saisie: string) {
  const a = normNom(nom);
  const b = normNom(saisie);
  if (!a || !b) return false;
  return a === b || b.includes(a);
}

export function lireJourWhatsapp(texte: string, maintenant: number): string | null {
  const t = texte.trim().replace(/\s/g, "");
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const fr = /^(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{4}))?$/.exec(t);
  let annee: number;
  let mois: number;
  let jour: number;
  if (iso) {
    annee = Number(iso[1]);
    mois = Number(iso[2]);
    jour = Number(iso[3]);
  } else if (fr) {
    jour = Number(fr[1]);
    mois = Number(fr[2]);
    annee = fr[3] ? Number(fr[3]) : new Date(maintenant).getUTCFullYear();
    if (!fr[3] && Date.UTC(annee, mois - 1, jour, 23, 59) < maintenant) annee += 1;
  } else {
    return null;
  }
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) return null;
  return `${annee}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
}

export function lireHeureWhatsapp(texte: string): string | null {
  const t = texte.trim().toLowerCase().replace(/\s/g, "");
  const m = /^(\d{1,2})(?:(?:h|:)(\d{2})?)?$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function libelleJour(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function libelleHeure(hm: string) {
  const [h, m] = hm.split(":");
  return `${Number(h)} h ${m}`;
}

function estArret(texte: string) {
  const n = normNom(texte);
  return n === "stop" || n === "annuler" || n === "arret";
}

function estAide(texte: string) {
  const n = normNom(texte);
  return n === "aide" || n === "help" || texte.trim() === "?";
}

function estOui(texte: string) {
  const n = normNom(texte);
  return n === "oui" || n === "ok" || n === "confirme" || n === "envoyer" || n === "yes" || n.startsWith("oui ");
}

function estNon(texte: string) {
  const n = normNom(texte);
  return n === "non" || n === "modifier" || n === "recommencer" || n.startsWith("non ");
}

function lireEmail(texte: string) {
  const m = texte.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  return m ? m[0].toLowerCase().replace(/[.,;]+$/, "") : null;
}

function tropTot(date: string, heure: string, maintenant: number) {
  return Date.parse(`${date}T${heure}:00Z`) < maintenant + 24 * 3600_000;
}

function questionSalle(ctx: ContexteWhatsapp) {
  if (ctx.salles.length === 0) return "Aucune salle n'est ouverte à la réservation pour l'instant.";
  const lignes = ctx.salles.map((s, i) => `${i + 1}. ${s.nom} (${s.capacite} places)`);
  return `Quelle salle ?\n${lignes.join("\n")}\nRéponds par le numéro.`;
}

function questionFormat(ctx: ContexteWhatsapp) {
  const lignes = ctx.formats.map((f, i) => `${i + 1}. ${f}`);
  return `Quel format ?\n${lignes.join("\n")}\nRéponds par le numéro ou le nom.`;
}

function questionThemes(ctx: ContexteWhatsapp, communaute: CommunauteWhatsapp | undefined) {
  const lignes = ctx.themes.map((t, i) => `${i + 1}. ${t}`);
  const connus = communaute?.themes.filter((t) => ctx.themes.includes(t)) ?? [];
  const consigne = connus.length
    ? `Réponds OK pour garder ${connus.join(", ")}, ou choisis 1 à 5 numéros.`
    : "Choisis 1 à 5 numéros.";
  return `Quels thèmes ?\n${lignes.join("\n")}\n${consigne}`;
}

function recap(etat: EtatWhatsapp, ctx: ContexteWhatsapp) {
  const b = etat.brouillon;
  const communaute = ctx.gerant?.communautes.find((c) => c.id === b.communauteId);
  const salle = ctx.salles.find((s) => s.id === b.salleId);
  return [
    `Je récapitule pour ${communaute?.nom ?? "ta communauté"} :`,
    `« ${b.titre ?? ""} »`,
    `${b.format ?? ""} · ${(b.themes ?? []).join(", ")}`,
    `${b.date ? libelleJour(b.date) : ""}, de ${b.debut ? libelleHeure(b.debut) : ""} à ${b.fin ? libelleHeure(b.fin) : ""}`,
    `${salle?.nom ?? "Salle"} · ${b.capacite ?? "?"} places`,
    "Réponds OUI pour envoyer la demande à l'IFT, ou NON pour recommencer la fiche.",
  ].join("\n");
}

export function question(etat: EtatWhatsapp, ctx: ContexteWhatsapp): string {
  const communaute = ctx.gerant?.communautes.find((c) => c.id === etat.brouillon.communauteId);
  switch (etat.etape) {
    case "nom":
      return "Quel est le nom de ta communauté ?";
    case "email":
      return "Envoie l'email de ton compte Agora Tech.";
    case "titre":
      return "Quel est le titre de l'événement ?";
    case "date":
      return "Quel jour ? Par exemple 20/12/2026. La demande se fait au moins 24 h à l'avance.";
    case "debut":
      return "À quelle heure ça commence ? Par exemple 14 h ou 14 h 30.";
    case "fin":
      return "À quelle heure ça finit ?";
    case "salle":
      return questionSalle(ctx);
    case "format":
      return questionFormat(ctx);
    case "themes":
      return questionThemes(ctx, communaute);
    case "description":
      return "Décris l'événement en quelques phrases (40 caractères minimum).";
    case "capacite": {
      const salle = ctx.salles.find((s) => s.id === etat.brouillon.salleId);
      return salle ? `Combien de places ? Cette salle en accueille ${salle.capacite} au maximum.` : "Combien de places ?";
    }
    case "confirmation":
      return recap(etat, ctx);
    case "envoi":
      return "J'envoie déjà cette demande. Si rien n'arrive, envoie STOP et recommence.";
  }
}

function rester(etat: EtatWhatsapp, ctx: ContexteWhatsapp, message: string): ResultatWhatsapp {
  return { etat: { ...etat, depuis: ctx.maintenant }, reponses: [message] };
}

function poser(etat: EtatWhatsapp, ctx: ContexteWhatsapp, etape: EtapeWhatsapp, champs: BrouillonWhatsapp, message: string): ResultatWhatsapp {
  return {
    etat: { ...etat, etape, brouillon: { ...etat.brouillon, ...champs }, depuis: ctx.maintenant },
    reponses: [message],
  };
}

function demarrer(ctx: ContexteWhatsapp, avant?: string): ResultatWhatsapp {
  if (!ctx.gerant) return { etat: null, reponses: [ctx.ambigu ? MSG_AMBIGU : MSG_INCONNU] };
  if (ctx.salles.length === 0) {
    const message = "Aucune salle n'est ouverte à la réservation pour l'instant. Réessaie plus tard, ou réserve depuis le site.";
    return { etat: null, reponses: avant ? [avant, message] : [message] };
  }
  const prenom = ctx.gerant.prenom ? `Bonjour ${ctx.gerant.prenom}. ` : "Bonjour. ";
  const bonjour = `${prenom}Je peux enregistrer une demande de salle pour l'IFT. Deux questions pour vérifier que tu gères bien la communauté. Quel est son nom ?`;
  return {
    etat: { etape: "nom", brouillon: {}, depuis: ctx.maintenant },
    reponses: avant ? [avant, bonjour] : [bonjour],
  };
}

function poserDate(etat: EtatWhatsapp, texte: string, ctx: ContexteWhatsapp): ResultatWhatsapp {
  const iso = lireJourWhatsapp(texte, ctx.maintenant);
  if (!iso) return rester(etat, ctx, "Je n'ai pas compris le jour. Écris par exemple 20/12/2026.");
  const finJour = Date.parse(`${iso}T23:59:00Z`);
  if (finJour < ctx.maintenant) return rester(etat, ctx, "Ce jour est déjà passé.");
  if (finJour < ctx.maintenant + 24 * 3600_000) {
    return rester(etat, ctx, "La demande doit être faite au moins 24 h à l'avance. Choisis un jour plus lointain.");
  }
  return poser(etat, ctx, "debut", { date: iso }, "À quelle heure ça commence ? Par exemple 14 h ou 14 h 30.");
}

function lireFormat(texte: string, formats: readonly string[]) {
  const n = Number(texte.trim());
  if (Number.isInteger(n) && n >= 1 && n <= formats.length) return formats[n - 1];
  const cible = normNom(texte);
  return formats.find((f) => normNom(f) === cible) ?? null;
}

function lireThemes(texte: string, ctx: ContexteWhatsapp, communaute: CommunauteWhatsapp): string[] | null {
  const n = normNom(texte);
  if (["ok", "oui", "memes", "meme", "pareil", "idem"].includes(n)) {
    const reprises = communaute.themes.filter((t) => ctx.themes.includes(t));
    return reprises.length ? reprises.slice(0, 5) : null;
  }
  if (!/^\d+(?:\s+\d+)*$/.test(texte.trim())) {
    const parNom = ctx.themes.filter((th) => n.includes(normNom(th)));
    if (parNom.length) return [...new Set(parNom)].slice(0, 5);
  }
  const nums = [...texte.matchAll(/\b\d+\b/g)].map((m) => Number(m[0]));
  if (nums.length && nums.every((i) => i >= 1 && i <= ctx.themes.length)) {
    return [...new Set(nums.map((i) => ctx.themes[i - 1]))].slice(0, 5);
  }
  return [];
}

function etapeNom(etat: EtatWhatsapp, texte: string, ctx: ContexteWhatsapp): ResultatWhatsapp {
  const matches = ctx.gerant!.communautes.filter((c) => nomProche(c.nom, texte));
  if (matches.length === 0) {
    return rester(etat, ctx, "Ce nom ne correspond à aucune communauté validée de ce compte. Envoie le nom exact, ou STOP.");
  }
  if (matches.length > 1) return rester(etat, ctx, "Plusieurs communautés correspondent. Envoie le nom complet.");
  return poser(etat, ctx, "email", { communauteId: matches[0].id }, "Merci. Pour confirmer que c'est bien ton compte, envoie l'email Agora Tech.");
}

function etapeConfirmation(etat: EtatWhatsapp, texte: string, ctx: ContexteWhatsapp): ResultatWhatsapp {
  if (estNon(texte)) {
    return {
      etat: { ...etat, etape: "titre", brouillon: { communauteId: etat.brouillon.communauteId }, depuis: ctx.maintenant },
      reponses: ["On recommence la fiche. Quel est le titre de l'événement ?"],
    };
  }
  if (!estOui(texte)) return rester(etat, ctx, "Réponds OUI pour envoyer la demande à l'IFT, ou NON pour recommencer la fiche.");
  const b = etat.brouillon;
  if (!etat.userId || !b.communauteId || !b.salleId || !b.date || !b.debut || !b.fin || !b.titre || !b.format || !b.themes?.length || !b.description || !b.capacite) {
    return demarrer(ctx, "Il manque des informations. On recommence.");
  }
  return {
    etat: { ...etat, depuis: ctx.maintenant },
    reponses: [],
    creer: {
      userId: etat.userId,
      communauteId: b.communauteId,
      salleId: b.salleId,
      debut: `${b.date}T${b.debut}`,
      fin: `${b.date}T${b.fin}`,
      titre: b.titre,
      format: b.format,
      themes: b.themes,
      description: b.description,
      capacite: b.capacite,
    },
  };
}

export function avancer(etat: EtatWhatsapp | null, texteBrut: string, ctx: ContexteWhatsapp): ResultatWhatsapp {
  const texte = texteBrut.replace(/\s+/g, " ").trim();
  if (!texte) return { etat, reponses: ["Je n'ai pas lu de texte. Réessaie."] };

  const expire = Boolean(etat && ctx.maintenant - etat.depuis > DUREE_CONVERSATION_MS);
  if (expire) etat = null;

  if (etat && estArret(texte)) {
    return { etat: null, reponses: ["Conversation effacée. Écris-moi quand tu veux recommencer."] };
  }
  if (!ctx.gerant) return { etat: null, reponses: [ctx.ambigu ? MSG_AMBIGU : MSG_INCONNU] };
  if (etat?.userId && etat.userId !== ctx.gerant.userId) etat = null;

  if (!etat) {
    if (estArret(texte)) return { etat: null, reponses: ["Rien n'est en cours. Écris-moi pour demander une salle."] };
    return demarrer(ctx, expire ? "La conversation précédente a expiré. On recommence." : undefined);
  }

  if (etat.etape === "envoi") return rester(etat, ctx, question(etat, ctx));

  const communaute = ctx.gerant.communautes.find((c) => c.id === etat.brouillon.communauteId);
  if (etat.etape !== "nom" && etat.etape !== "email" && !communaute) {
    return demarrer(ctx, "Cette communauté n'est plus gérée par ton compte. On recommence.");
  }
  if (estAide(texte)) return rester(etat, ctx, question(etat, ctx));

  switch (etat.etape) {
    case "nom":
      return etapeNom(etat, texte, ctx);
    case "email": {
      const email = lireEmail(texte);
      if (!email || email !== ctx.gerant.email.toLowerCase()) {
        return rester(etat, ctx, "Cet email ne correspond pas au compte lié à ce numéro. Réessaie, ou envoie STOP.");
      }
      const nom = ctx.gerant.communautes.find((c) => c.id === etat.brouillon.communauteId)?.nom ?? "ta communauté";
      return {
        etat: { ...etat, etape: "titre", userId: ctx.gerant.userId, depuis: ctx.maintenant },
        reponses: [`C'est bien toi, pour ${nom}.`, "Quel est le titre de l'événement ?"],
      };
    }
    case "titre":
      if (texte.length < 4) return rester(etat, ctx, "Titre trop court (4 caractères minimum).");
      if (texte.length > 120) return rester(etat, ctx, "120 caractères maximum pour le titre.");
      return poser(etat, ctx, "date", { titre: texte }, question({ ...etat, etape: "date" }, ctx));
    case "date":
      return poserDate(etat, texte, ctx);
    case "debut": {
      const heure = lireHeureWhatsapp(texte);
      if (!heure) {
        if (lireJourWhatsapp(texte, ctx.maintenant)) return poserDate(etat, texte, ctx);
        return rester(etat, ctx, "Je n'ai pas compris l'heure. Par exemple 14 h ou 14 h 30.");
      }
      if (!etat.brouillon.date || tropTot(etat.brouillon.date, heure, ctx.maintenant)) {
        return rester(etat, ctx, "Cette heure est dans moins de 24 h. Choisis une heure plus tardive, ou envoie un autre jour (par exemple 20/12/2026).");
      }
      return poser(etat, ctx, "fin", { debut: heure }, "À quelle heure ça finit ?");
    }
    case "fin": {
      const heure = lireHeureWhatsapp(texte);
      if (!heure) return rester(etat, ctx, "Je n'ai pas compris l'heure. Par exemple 16 h 30.");
      const debut = Date.parse(`${etat.brouillon.date}T${etat.brouillon.debut}:00Z`);
      const fin = Date.parse(`${etat.brouillon.date}T${heure}:00Z`);
      if (!(fin > debut)) return rester(etat, ctx, "La fin doit être après le début, le même jour.");
      if (fin - debut > 14 * 3600_000) return rester(etat, ctx, "14 heures maximum. Choisis une heure de fin plus tôt.");
      return poser(etat, ctx, "salle", { fin: heure }, questionSalle(ctx));
    }
    case "salle": {
      const n = Number(texte.trim());
      let salle = Number.isInteger(n) && n >= 1 && n <= ctx.salles.length ? ctx.salles[n - 1] : undefined;
      if (!salle) {
        const cible = normNom(texte);
        const parNom = ctx.salles.filter((s) => normNom(s.nom) === cible);
        if (parNom.length === 1) salle = parNom[0];
      }
      if (!salle) return rester(etat, ctx, `Ce numéro de salle n'existe pas.\n${questionSalle(ctx)}`);
      return poser(etat, ctx, "format", { salleId: salle.id }, questionFormat(ctx));
    }
    case "format": {
      const format = lireFormat(texte, ctx.formats);
      if (!format) return rester(etat, ctx, `Je n'ai pas reconnu le format.\n${questionFormat(ctx)}`);
      return poser(etat, ctx, "themes", { format }, questionThemes(ctx, communaute));
    }
    case "themes": {
      const lus = lireThemes(texte, ctx, communaute!);
      if (lus === null) return rester(etat, ctx, `Cette communauté n'a pas de thème à reprendre.\n${questionThemes(ctx, communaute)}`);
      if (lus.length === 0) return rester(etat, ctx, `Je n'ai pas reconnu les thèmes.\n${questionThemes(ctx, communaute)}`);
      return poser(etat, ctx, "description", { themes: lus }, "Décris l'événement en quelques phrases (40 caractères minimum).");
    }
    case "description":
      if (texte.length < 40) return rester(etat, ctx, `Décris l'événement en 40 caractères minimum (là : ${texte.length}).`);
      if (texte.length > 3000) return rester(etat, ctx, "3000 caractères maximum.");
      return poser(etat, ctx, "capacite", { description: texte }, question({ ...etat, etape: "capacite" }, ctx));
    case "capacite": {
      const n = Number(texte.replace(/\s/g, ""));
      if (!Number.isInteger(n) || n < 1) return rester(etat, ctx, "Envoie un nombre de places, par exemple 30.");
      const salle = ctx.salles.find((s) => s.id === etat.brouillon.salleId);
      if (salle && n > salle.capacite) return rester(etat, ctx, `Cette salle accueille ${salle.capacite} personnes au maximum.`);
      const suivant: EtatWhatsapp = { ...etat, etape: "confirmation", brouillon: { ...etat.brouillon, capacite: n }, depuis: ctx.maintenant };
      return { etat: suivant, reponses: [recap(suivant, ctx)] };
    }
    case "confirmation":
      return etapeConfirmation(etat, texte, ctx);
    default:
      return demarrer(ctx, "On recommence.");
  }
}
