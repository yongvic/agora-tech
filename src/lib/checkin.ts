import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { assurerPasseport, PREFIXE_QR } from "@/lib/passeports";
import { notifierPasseportExpress } from "@/lib/canaux/notifications";
import { REGEX_TELEPHONE } from "@/lib/validation";
import { expressCrees, plafondExpress } from "@/lib/presences";
import type { ModePresence } from "@/generated/prisma/client";

// Empreinte d'un jeton de QR : le téléphone du responsable ne reçoit que des empreintes,
// il peut reconnaître un QR scanné sans pouvoir fabriquer de QR valides.
export const empreinte = (jeton: string) => createHash("sha256").update(`${PREFIXE_QR}${jeton}`).digest("hex");

const H = 3600_000;

// Le responsable de la communauté organisatrice (ou l'admin IFT) peut faire le check-in.
// Liste téléchargeable de 24 h avant à 12 h après la fin (préparation hors ligne).
// Envoi des présences jusqu'à 72 h après la fin : un téléphone resté sans réseau peut encore vider sa file
// (l'heure de chaque scan doit toujours tomber pendant l'événement, voir synchroniser).
export const ENVOI_TARDIF_H = 72;
export async function evenementPourCheckin(evenementId: string, userId: string, role: unknown, usage: "liste" | "envoi" = "liste") {
  const ev = await db.evenement.findUnique({
    where: { id: evenementId },
    select: {
      id: true,
      slug: true,
      titre: true,
      debut: true,
      fin: true,
      capacite: true,
      statut: true,
      communaute: { select: { statut: true, responsables: { where: { userId }, select: { userId: true } } } },
    },
  });
  if (!ev || ev.statut !== "publie") return null;
  if (role !== "admin_ift" && ev.communaute.responsables.length === 0) return null;
  const maintenant = Date.now();
  const finFenetre = ev.fin.getTime() + (usage === "envoi" ? ENVOI_TARDIF_H : 12) * H;
  if (maintenant < ev.debut.getTime() - 24 * H || maintenant > finFenetre) return null;
  return ev;
}

export async function listeCheckin(evenementId: string, capacite: number) {
  // Les comptes créés avant les passeports n'en ont pas encore : on les crée pour qu'ils figurent dans la liste.
  const sansPasseport = await db.inscription.findMany({
    where: { evenementId, statut: { in: ["inscrit", "en_attente"] }, user: { passeport: null } },
    select: { userId: true },
  });
  for (const i of sansPasseport) await assurerPasseport(i.userId);

  const [inscriptions, presences, express] = await Promise.all([
    db.inscription.findMany({
      where: { evenementId, statut: { in: ["inscrit", "en_attente"] } },
      select: { statut: true, user: { select: { id: true, name: true, passeport: { select: { qrToken: true } } } } },
      orderBy: { user: { name: "asc" } },
    }),
    db.presence.findMany({ where: { evenementId }, select: { userId: true } }),
    expressCrees(evenementId),
  ]);
  const presents = new Set(presences.map((p) => p.userId));
  return {
    participants: inscriptions
      .filter((i) => i.user.passeport)
      .map((i) => ({
        h: empreinte(i.user.passeport!.qrToken),
        n: i.user.name,
        s: presents.has(i.user.id) ? ("present" as const) : i.statut,
      })),
    presents: presents.size,
    confirmes: inscriptions.filter((i) => i.statut === "inscrit").length,
    expressRestants: Math.max(0, plafondExpress(capacite) - express),
  };
}

// ---------- Synchronisation des présences ----------

const schemaElement = z.discriminatedUnion("type", [
        z.object({ cle: z.string().max(64), type: z.literal("qr"), jeton: z.string().max(200), le: z.number() }),
        z.object({ cle: z.string().max(64), type: z.literal("manuel"), h: z.string().length(64), le: z.number() }),
        z.object({
          cle: z.string().max(64),
          type: z.literal("express"),
          nom: z.string().trim().min(2).max(100),
          email: z.email().trim().toLowerCase(),
          telephone: z.string().trim().regex(REGEX_TELEPHONE),
          le: z.number(),
        }),
]);

// Chaque élément est validé séparément : une seule saisie invalide ne bloque pas toute la file du téléphone.
const schemaSync = z.object({
  appareilId: z.string().max(64).optional(),
  elements: z.array(z.unknown()).max(500),
});

export type ResultatElement = { cle: string; etat: "present" | "deja" | "inconnu" | "invalide" | "plafond"; nom?: string };

export async function synchroniser(
  ev: { id: string; debut: Date; fin: Date; capacite: number },
  scanneurId: string,
  corps: unknown,
): Promise<{ resultats: ResultatElement[] } | null> {
  const r = schemaSync.safeParse(corps);
  if (!r.success) return null;
  const { appareilId, elements: bruts } = r.data;
  // L'heure du scan vient du téléphone : elle doit tomber dans la fenêtre de l'événement (3 h de marge).
  const dansFenetre = (le: number) => le >= ev.debut.getTime() - 3 * H && le <= ev.fin.getTime() + 3 * H;

  const resultats: ResultatElement[] = [];
  let empreintesInscrits: Map<string, string> | null = null;
  let expressRestants = plafondExpress(ev.capacite) - (await expressCrees(ev.id));

  for (const brut of bruts) {
    const v = schemaElement.safeParse(brut);
    if (!v.success) {
      const cle = typeof (brut as { cle?: unknown })?.cle === "string" ? (brut as { cle: string }).cle : "";
      if (cle) resultats.push({ cle, etat: "invalide" });
      continue;
    }
    const el = v.data;
    // 3 : horloge du téléphone fausse -> on garde la présence avec l'heure du serveur, si l'envoi a lieu pendant l'événement.
    let le = el.le;
    if (!dansFenetre(le)) {
      if (!dansFenetre(Date.now())) {
        resultats.push({ cle: el.cle, etat: "invalide" });
        continue;
      }
      le = Date.now();
    }
    let userId: string | null = null;
    let nom: string | undefined;
    let mode: ModePresence = el.type;

    if (el.type === "qr") {
      const jeton = el.jeton.startsWith(PREFIXE_QR) ? el.jeton.slice(PREFIXE_QR.length) : null;
      const p = jeton ? await db.passeport.findUnique({ where: { qrToken: jeton }, select: { userId: true, user: { select: { name: true } } } }) : null;
      userId = p?.userId ?? null;
      nom = p?.user.name;
    } else if (el.type === "manuel") {
      // Présence cochée à la main dans la liste des inscrits (empreinte du passeport).
      if (!empreintesInscrits) {
        const ins = await db.inscription.findMany({
          where: { evenementId: ev.id, statut: { in: ["inscrit", "en_attente"] } },
          select: { user: { select: { id: true, passeport: { select: { qrToken: true } } } } },
        });
        empreintesInscrits = new Map(ins.filter((i) => i.user.passeport).map((i) => [empreinte(i.user.passeport!.qrToken), i.user.id]));
      }
      userId = empreintesInscrits.get(el.h) ?? null;
    } else {
      // Passeport express (série 5) : compte existant avec cet email, sinon nouveau compte.
      const existant = await db.user.findUnique({ where: { email: el.email }, select: { id: true, name: true, telephone: true } });
      const chiffres = (t: string | null) => (t ?? "").replace(/\D/g, "");
      if (existant) {
        // Taper l'email d'un compte ne suffit pas : le téléphone doit être celui du compte.
        if (chiffres(existant.telephone) !== chiffres(el.telephone)) {
          resultats.push({ cle: el.cle, etat: "invalide" });
          continue;
        }
        userId = existant.id;
        nom = existant.name;
        // Inscrite à l'événement : équivaut à la coche dans la liste des inscrits. Sinon l'organisateur n'a fait
        // que taper un email et un téléphone : la présence est gardée mais ne compte pas comme vérifiée.
        const inscrite = await db.inscription.findFirst({ where: { evenementId: ev.id, userId: existant.id, statut: { in: ["inscrit", "en_attente"] } }, select: { id: true } });
        mode = inscrite ? "manuel" : "express_compte";
      } else if (expressRestants <= 0 || plafondExpress(ev.capacite) - (await expressCrees(ev.id)) <= 0) {
        // Recompté juste avant la création : un autre téléphone peut avoir créé des passeports entre-temps.
        // Plafond atteint : la personne doit créer son passeport elle-même (ou se faire scanner avec un QR).
        resultats.push({ cle: el.cle, etat: "plafond" });
        continue;
      } else {
        try {
          // Création directe du compte, SANS ouvrir de session : l'inscription normale connecterait
          // le téléphone du responsable sur ce nouveau compte (cookie de session).
          const ctx = await auth.$context;
          const user = await ctx.internalAdapter.createUser({
            name: el.nom,
            email: el.email,
            telephone: el.telephone,
            consentementLe: new Date(), // accord recueilli de vive voix à l'entrée (case cochée par le responsable)
          }, { method: "admin" });
          // Mot de passe aléatoire : la personne choisit le sien avec « mot de passe oublié » (lien envoyé ci-dessous).
          await ctx.internalAdapter.linkAccount({
            userId: user.id,
            providerId: "credential",
            accountId: user.id,
            password: await ctx.password.hash(randomBytes(24).toString("base64url")),
          });
          userId = user.id;
          nom = el.nom;
          await assurerPasseport(userId, "express_sur_place");
          await db.passeport.update({ where: { userId }, data: { origine: "express_sur_place" } });
          // Sans mot de passe, la personne doit savoir comment retrouver son passeport.
          await notifierPasseportExpress(userId);
          expressRestants--;
          mode = "express";
        } catch (e) {
          console.error("Passeport express :", e);
          userId = null;
        }
      }
    }

    if (!userId) {
      resultats.push({ cle: el.cle, etat: "inconnu" });
      continue;
    }
    const deja = await db.presence.findUnique({ where: { evenementId_userId: { evenementId: ev.id, userId } }, select: { id: true } });
    if (deja) {
      resultats.push({ cle: el.cle, etat: "deja", nom });
      continue;
    }
    try {
      await db.presence.create({
        data: { evenementId: ev.id, userId, mode, scanneeLe: new Date(le), scanneePar: scanneurId, appareilId: appareilId ?? null },
      });
      resultats.push({ cle: el.cle, etat: "present", nom });
    } catch (e) {
      // Deux téléphones ont scanné la même personne au même instant : la présence existe déjà.
      if ((e as { code?: string }).code === "P2002") resultats.push({ cle: el.cle, etat: "deja", nom });
      else throw e;
    }
  }
  return { resultats };
}
