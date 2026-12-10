import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { assurerPasseport } from "@/lib/passeports";
import { emailVerifie, rattacherCommunautesEnAttente } from "@/lib/responsables";
import { DUREE_LIEN_MOT_DE_PASSE_H, envoyerLienMotDePasse, envoyerLienVerification } from "@/lib/canaux/notifications";
import { REGEX_TELEPHONE } from "@/lib/validation";

// Adresses fournies automatiquement par Vercel : domaine de production, URL de la branche, URL du déploiement.
const https = (hote?: string) => (hote ? `https://${hote}` : undefined);
const adresseProduction = process.env.BETTER_AUTH_URL ?? https(process.env.VERCEL_PROJECT_PRODUCTION_URL);

// Adresses autorisées à envoyer les formulaires : l'adresse principale, plus celles des prévisualisations.
const originesAutorisees = [
  adresseProduction,
  https(process.env.VERCEL_BRANCH_URL),
  https(process.env.VERCEL_URL),
].filter((o): o is string => Boolean(o));

export const googleActif = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  ...(adresseProduction ? { baseURL: adresseProduction } : {}),
  trustedOrigins: originesAutorisees,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // Mot de passe oublié : lien valable 1 heure, envoyé directement (jamais conservé dans la file).
    resetPasswordTokenExpiresIn: DUREE_LIEN_MOT_DE_PASSE_H * 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      await envoyerLienMotDePasse(user, token);
    },
    // Recevoir le lien prouve que l'email est bien celui de la personne : il devient vérifié.
    onPasswordReset: async ({ user }) => {
      await emailVerifie(user.id, user.email);
    },
  },
  // Vérification d'email facultative (décision du 10/12) : la connexion reste possible sans elle ;
  // l'email vérifié permet le rattachement automatique à sa communauté et la liaison avec Google.
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    expiresIn: 3 * 24 * 3600,
    sendVerificationEmail: async ({ user, url }) => {
      await envoyerLienVerification(user, url);
    },
    afterEmailVerification: async (user) => {
      await rattacherCommunautesEnAttente(user.id, user.email, true);
    },
  },
  // Personne ne modifie son compte par l'API brute : nom, téléphone et accord passent par nos propres formulaires.
  disabledPaths: ["/update-user"],
  // Limiteur des appels HTTP à /api/auth, stocké en base pour tenir entre les instances serverless.
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      // Par adresse IP : limites larges, tout le Wi-Fi de l'IFT partage la même adresse pendant un événement.
      "/sign-in/email": { window: 900, max: 300 },
      "/sign-up/email": { window: 3600, max: 200 },
      "/request-password-reset": { window: 3600, max: 60 },
      "/send-verification-email": { window: 3600, max: 60 },
    },
  },
  // Connexion Google, active seulement si les identifiants Google sont configurés.
  // Un compte « mot de passe » existant n'est relié à Google que si son email a été vérifié (protection de Better Auth).
  ...(googleActif
    ? { socialProviders: { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" as const } } }
    : {}),
  user: {
    additionalFields: {
      // Le rôle ne peut jamais être choisi à l'inscription : tout le monde commence « participant ».
      // Seul l'admin IFT (ou le script de promotion) peut le changer.
      role: { type: "string", required: false, defaultValue: "participant", input: false },
      telephone: { type: "string", required: false },
      langue: { type: "string", required: false, defaultValue: "fr" },
      consentementLe: { type: "date", required: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Règles valables pour toute création de compte, y compris par un appel direct à l'API :
        // téléphone valide et consentement obligatoires, rôle toujours « participant ».
        before: async (user, context) => {
          const name = typeof user.name === "string" ? user.name.trim().replace(/\s+/g, " ") : user.name;
          // Compte créé par Google : pas de téléphone ni d'accord à ce stade.
          // La personne les donne juste après, sur « compléter mon profil » (exigé par exigerRole).
          if (context?.path?.startsWith("/callback")) {
            return { data: { ...user, name, telephone: null, role: "participant", consentementLe: null } };
          }
          const telephone = typeof user.telephone === "string" ? user.telephone.trim() : "";
          if (!REGEX_TELEPHONE.test(telephone)) {
            throw new APIError("BAD_REQUEST", { message: "Numéro de téléphone invalide." });
          }
          if (!user.consentementLe) {
            throw new APIError("BAD_REQUEST", { message: "Le consentement est obligatoire." });
          }
          // La date de consentement est fixée par le serveur, jamais reprise du client.
          return { data: { ...user, name, telephone, role: "participant", consentementLe: new Date() } };
        },
        // Le responsable déclaré d'une communauté validée récupère sa vitrine à la création du passeport,
        // seulement si son email est vérifié (sinon l'admin IFT confirme le rattachement).
        after: async (user) => {
          await assurerPasseport(user.id);
          await rattacherCommunautesEnAttente(user.id, user.email, Boolean(user.emailVerified));
        },
      },
    },
  },
  // nextCookies doit rester le dernier plugin : il pose les cookies quand on appelle l'API depuis une action serveur.
  plugins: [nextCookies()],
});

export type SessionAgora = typeof auth.$Infer.Session;
