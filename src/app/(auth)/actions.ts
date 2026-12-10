"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { APIError } from "better-auth/api";
import { auth, googleActif } from "@/lib/auth";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { adresseIp, MINUTE, unDepasse } from "@/lib/limite";
import { lireSession } from "@/lib/session";
import { REGEX_TELEPHONE } from "@/lib/validation";

export type EtatFormulaire = {
  ok?: boolean;
  message?: string;
  erreurs?: Record<string, string>;
  valeurs?: Record<string, string>;
};

function erreursParChamp(issues: z.core.$ZodIssue[]) {
  const erreurs: Record<string, string> = {};
  for (const issue of issues) {
    const champ = String(issue.path[0] ?? "formulaire");
    erreurs[champ] ??= issue.message;
  }
  return erreurs;
}

// Une redirection après connexion n'est acceptée que vers une page du site (jamais vers un autre domaine).
function cheminSur(suite: FormDataEntryValue | null) {
  if (typeof suite !== "string" || !suite.startsWith("/") || suite.includes("\\")) return null;
  const base = "http://agora.local";
  const url = new URL(suite, base);
  return url.origin === base ? url.pathname + url.search : null;
}

const schemaInscription = z.object({
  nom: z.string().trim().min(2, "Indique ton nom complet."),
  email: z.email("Adresse email invalide.").trim().toLowerCase(),
  telephone: z
    .string()
    .trim()
    .regex(REGEX_TELEPHONE, "Numéro invalide (ex. +228 90 00 00 00)."),
  motDePasse: z.string().min(8, "8 caractères minimum."),
  consentement: z.literal("on", { error: "Ton accord est nécessaire pour créer le passeport." }),
});

export async function inscrire(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const brut = Object.fromEntries(formData);
  const valeurs = { nom: String(brut.nom ?? ""), email: String(brut.email ?? ""), telephone: String(brut.telephone ?? "") };
  const resultat = schemaInscription.safeParse(brut);
  if (!resultat.success) {
    return { erreurs: erreursParChamp(resultat.error.issues), valeurs };
  }
  const { nom, email, telephone, motDePasse } = resultat.data;
  // Limite large par adresse IP : tout le Wi-Fi de l'IFT sort par la même adresse pendant un événement.
  if (await unDepasse([{ cle: `inscription:ip:${await adresseIp()}`, max: 200, fenetreMs: 60 * MINUTE }])) {
    return { message: "Trop de comptes créés depuis cette connexion. Réessaie dans une heure.", valeurs };
  }
  try {
    await auth.api.signUpEmail({
      body: { name: nom, email, password: motDePasse, telephone, consentementLe: new Date(), callbackURL: "/mon-espace?email=verifie" },
      headers: await headers(),
    });
  } catch (e) {
    if (e instanceof APIError) {
      const existe = String(e.body?.code ?? "").includes("EXIST");
      return { message: existe ? "Un compte existe déjà avec cet email. Connecte-toi." : "Inscription impossible pour le moment.", valeurs };
    }
    throw e;
  }
  redirect(ACCUEIL_PAR_ROLE.participant);
}

const schemaConnexion = z.object({
  email: z.email("Adresse email invalide.").trim().toLowerCase(),
  motDePasse: z.string().min(1, "Mot de passe requis."),
});

export async function connecter(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const brut = Object.fromEntries(formData);
  const valeurs = { email: String(brut.email ?? "") };
  const resultat = schemaConnexion.safeParse(brut);
  if (!resultat.success) {
    return { erreurs: erreursParChamp(resultat.error.issues), valeurs };
  }
  // 10 essais par compte sur 15 minutes : assez pour se tromper, trop peu pour deviner. La limite par adresse IP
  // reste large : pendant un événement, toute la salle passe par le même Wi-Fi.
  const trop = await unDepasse([
    { cle: `connexion:email:${resultat.data.email}`, max: 10, fenetreMs: 15 * MINUTE },
    { cle: `connexion:ip:${await adresseIp()}`, max: 300, fenetreMs: 15 * MINUTE },
  ]);
  if (trop) return { message: "Trop de tentatives. Attends 15 minutes ou choisis un nouveau mot de passe.", valeurs };
  let destination: string;
  try {
    const reponse = await auth.api.signInEmail({
      body: { email: resultat.data.email, password: resultat.data.motDePasse },
      headers: await headers(),
    });
    const role = (reponse.user as { role?: unknown }).role;
    destination = cheminSur(formData.get("suite")) ?? (estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/");
  } catch (e) {
    if (e instanceof APIError) {
      return { message: "Email ou mot de passe incorrect.", valeurs };
    }
    throw e;
  }
  redirect(destination);
}

export async function deconnecter() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}

// ─── Mot de passe oublié ────────────────────────────────────────────────────
// La réponse est la même que le compte existe ou non : on ne révèle pas qui a un passeport.
export async function demanderReinitialisation(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const brut = String(formData.get("email") ?? "");
  const r = z.email("Adresse email invalide.").trim().toLowerCase().safeParse(brut);
  if (!r.success) return { erreurs: { email: r.error.issues[0]?.message ?? "Adresse email invalide." }, valeurs: { email: brut } };
  const trop = await unDepasse([
    { cle: `reinitialisation:email:${r.data}`, max: 3, fenetreMs: 60 * MINUTE },
    { cle: `reinitialisation:ip:${await adresseIp()}`, max: 60, fenetreMs: 60 * MINUTE },
  ]);
  if (!trop) {
    await auth.api.requestPasswordReset({ body: { email: r.data } });
  }
  return { ok: true, valeurs: { email: r.data } };
}

const schemaNouveauMotDePasse = z
  .object({
    jeton: z.string().min(10, "Lien invalide : demande un nouveau lien."),
    motDePasse: z.string().min(8, "8 caractères minimum.").max(128, "128 caractères maximum."),
    confirmation: z.string(),
  })
  .refine((d) => d.motDePasse === d.confirmation, { path: ["confirmation"], message: "Les deux mots de passe sont différents." });

export async function reinitialiser(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const r = schemaNouveauMotDePasse.safeParse(Object.fromEntries(formData));
  if (!r.success) return { erreurs: erreursParChamp(r.error.issues) };
  try {
    await auth.api.resetPassword({ body: { newPassword: r.data.motDePasse, token: r.data.jeton } });
  } catch (e) {
    if (e instanceof APIError) return { message: "Ce lien n'est plus valable (il expire au bout d'une heure et ne sert qu'une fois). Demande un nouveau lien." };
    throw e;
  }
  redirect("/connexion?motdepasse=change");
}

// Renvoyer l'email de vérification depuis son espace.
export async function renvoyerVerification(): Promise<EtatFormulaire> {
  const session = await lireSession();
  if (!session) redirect("/connexion");
  if (session.user.emailVerified) return { ok: true };
  if (await depasseVerification(session.user.id)) return { message: "Un email vient déjà de partir. Vérifie tes courriers indésirables." };
  await auth.api.sendVerificationEmail({ body: { email: session.user.email, callbackURL: "/mon-espace?email=verifie" } });
  return { ok: true };
}
const depasseVerification = (userId: string) => unDepasse([{ cle: `verification:${userId}`, max: 3, fenetreMs: 60 * MINUTE }]);

// Connexion ou inscription avec Google. Au retour, /connexion renvoie vers l'espace du rôle,
// et un nouveau compte passe d'abord par « compléter mon profil ».
export async function connexionGoogle(formData: FormData) {
  if (!googleActif) redirect("/connexion?error=google");
  const suite = cheminSur(formData.get("suite"));
  const res = await auth.api.signInSocial({
    body: { provider: "google", callbackURL: suite ?? "/connexion", newUserCallbackURL: "/completer-profil", errorCallbackURL: "/connexion" },
    headers: await headers(),
  });
  if (!res.url) redirect("/connexion?error=google");
  redirect(res.url);
}
