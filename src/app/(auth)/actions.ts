"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { APIError } from "better-auth/api";
import { auth, googleActif } from "@/lib/auth";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { REGEX_TELEPHONE } from "@/lib/validation";

export type EtatFormulaire = {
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
  try {
    await auth.api.signUpEmail({
      body: { name: nom, email, password: motDePasse, telephone, consentementLe: new Date() },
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
