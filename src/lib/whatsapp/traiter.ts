import "server-only";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { schemaDemande } from "@/lib/demandes";
import { conflitsSalle, FORMATS, heure, jourCourt, numeroDemande } from "@/lib/evenements";
import { depasse } from "@/lib/limite";
import { notifierNouvelleDemande } from "@/lib/canaux/notifications";
import { avecEclaircissement } from "@/lib/whatsapp/eclaircir-appel";
import {
  ETAPES_WHATSAPP,
  avancer,
  memesTelephones,
  question,
  type BrouillonWhatsapp,
  type ContexteWhatsapp,
  type DemandeWhatsapp,
  type EtapeWhatsapp,
  type EtatWhatsapp,
} from "@/lib/whatsapp/conversation";

const ETAPE_CHAMP: Record<string, EtapeWhatsapp> = {
  communauteId: "nom",
  titre: "titre",
  debut: "debut",
  fin: "fin",
  salleId: "salle",
  format: "format",
  themes: "themes",
  description: "description",
  capacite: "capacite",
};

function lireBrouillon(v: Prisma.JsonValue): BrouillonWhatsapp {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const o = v as Record<string, unknown>;
  const themes = Array.isArray(o.themes) ? o.themes.filter((t): t is string => typeof t === "string") : undefined;
  return {
    communauteId: typeof o.communauteId === "string" ? o.communauteId : undefined,
    titre: typeof o.titre === "string" ? o.titre : undefined,
    date: typeof o.date === "string" ? o.date : undefined,
    debut: typeof o.debut === "string" ? o.debut : undefined,
    fin: typeof o.fin === "string" ? o.fin : undefined,
    salleId: typeof o.salleId === "string" ? o.salleId : undefined,
    format: typeof o.format === "string" ? o.format : undefined,
    themes,
    description: typeof o.description === "string" ? o.description : undefined,
    capacite: typeof o.capacite === "number" ? o.capacite : undefined,
  };
}

function lireEtat(ligne: { etape: string; userId: string | null; brouillon: Prisma.JsonValue; updatedAt: Date }): EtatWhatsapp | null {
  if (!ETAPES_WHATSAPP.includes(ligne.etape as EtapeWhatsapp)) return null;
  return { etape: ligne.etape as EtapeWhatsapp, userId: ligne.userId ?? undefined, brouillon: lireBrouillon(ligne.brouillon), depuis: ligne.updatedAt.getTime() };
}

async function sauver(telephone: string, etat: EtatWhatsapp) {
  const data = {
    etape: etat.etape,
    userId: etat.userId ?? null,
    communauteId: etat.brouillon.communauteId ?? null,
    brouillon: etat.brouillon as Prisma.InputJsonValue,
  };
  await db.conversationWhatsapp.upsert({ where: { telephone }, create: { telephone, ...data }, update: data });
}

async function contextePour(telephone: string): Promise<ContexteWhatsapp> {
  const [liens, salles] = await Promise.all([
    db.responsableCommunaute.findMany({
      where: { communaute: { statut: "validee" } },
      select: {
        user: { select: { id: true, name: true, email: true, telephone: true } },
        communaute: { select: { id: true, nom: true, themes: true, contactTelephone: true } },
      },
    }),
    db.salle.findMany({ where: { active: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true, capacite: true } }),
  ]);

  const groupes = new Map<string, { userId: string; prenom: string; email: string; communautes: Map<string, { id: string; nom: string; themes: string[] }> }>();
  for (const l of liens) {
    const parCompte = memesTelephones(l.user.telephone, telephone);
    const parContact = memesTelephones(l.communaute.contactTelephone, telephone);
    if (!parCompte && !parContact) continue;
    let g = groupes.get(l.user.id);
    if (!g) {
      g = { userId: l.user.id, prenom: l.user.name.trim().split(/\s+/)[0] ?? "", email: l.user.email, communautes: new Map() };
      groupes.set(l.user.id, g);
    }
    // Le téléphone du compte est vrai pour chaque communauté de la personne : toutes sont proposées.
    // Le téléphone de contact ne prouve que la communauté qui l'a déclaré.
    g.communautes.set(l.communaute.id, { id: l.communaute.id, nom: l.communaute.nom, themes: l.communaute.themes });
  }

  const retenus = [...groupes.values()];
  return {
    maintenant: Date.now(),
    ambigu: retenus.length > 1,
    gerant:
      retenus.length === 1
        ? { userId: retenus[0].userId, prenom: retenus[0].prenom, email: retenus[0].email, communautes: [...retenus[0].communautes.values()] }
        : null,
    salles,
    formats: FORMATS,
    themes: THEMES,
  };
}

async function enregistrer(d: DemandeWhatsapp, telephone: string): Promise<{ ok: true; numero: string } | { ok: false; etape: EtapeWhatsapp; message: string }> {
  const lien = await db.responsableCommunaute.findUnique({
    where: { communauteId_userId: { communauteId: d.communauteId, userId: d.userId } },
    select: { user: { select: { telephone: true } }, communaute: { select: { statut: true, contactTelephone: true } } },
  });
  const telOk = lien && (memesTelephones(lien.user.telephone, telephone) || memesTelephones(lien.communaute.contactTelephone, telephone));
  if (!lien || lien.communaute.statut !== "validee" || !telOk) {
    return { ok: false, etape: "nom", message: "Ce compte ne correspond plus à ce numéro. On recommence : envoie le nom de ta communauté." };
  }

  const r = schemaDemande.safeParse({
    communauteId: d.communauteId,
    salleId: d.salleId,
    debut: d.debut,
    fin: d.fin,
    titre: d.titre,
    format: d.format,
    themes: d.themes,
    description: d.description,
    capacite: d.capacite,
  });
  if (!r.success) {
    const issue = r.error.issues[0];
    return { ok: false, etape: ETAPE_CHAMP[String(issue?.path[0] ?? "")] ?? "confirmation", message: issue?.message ?? "La demande n'est pas complète." };
  }

  const data = r.data;
  const salle = await db.salle.findFirst({ where: { id: data.salleId, active: true }, select: { capacite: true } });
  if (!salle) return { ok: false, etape: "salle", message: "Cette salle n'est plus disponible. Choisis-en une autre." };
  if (data.capacite > salle.capacite) return { ok: false, etape: "capacite", message: `Cette salle accueille ${salle.capacite} personnes au maximum.` };

  const conflits = await conflitsSalle(data.salleId, data.montageDebut ?? data.debut, data.fin);
  if (conflits.length > 0) {
    const c = conflits[0];
    return {
      ok: false,
      etape: "date",
      message: `Cette salle est déjà réservée sur ce créneau (${jourCourt(c.debut)}, ${heure(c.montageDebut ?? c.debut)} à ${heure(c.fin)}). Envoie un autre jour.`,
    };
  }

  const demande = await db.demandeSalle.create({
    data: {
      communauteId: data.communauteId,
      salleId: data.salleId,
      demandeurId: d.userId,
      debut: data.debut,
      fin: data.fin,
      titre: data.titre,
      format: data.format,
      themes: data.themes,
      description: data.description,
      capacite: data.capacite,
    },
    select: { id: true, numero: true },
  });
  revalidatePath("/communaute", "layout");
  revalidatePath("/admin/demandes");
  await notifierNouvelleDemande(demande.id);
  return { ok: true, numero: numeroDemande(demande.numero) };
}

// Un message reçu sur le numéro Agora Tech. Répond par les textes à renvoyer, dans l'ordre.
export async function traiterMessageWhatsapp(de: string, texte: string): Promise<string[]> {
  const telephone = de.replace(/\D/g, "");
  if (telephone.length < 8 || telephone.length > 15) return ["Ce numéro n'est pas utilisable pour une demande de salle."];
  if (texte.length > 2000) return ["Message trop long. Envoie un texte plus court."];
  if (await depasse(`wa:${telephone.slice(-8)}`, 40, 3600_000)) {
    return ["Trop de messages pour l'instant. Réessaie dans une heure, ou réserve depuis le site."];
  }

  const ctx = await contextePour(telephone);
  const ligne = await db.conversationWhatsapp.findUnique({ where: { telephone } });
  const resultat = avancer(ligne ? lireEtat(ligne) : null, texte, ctx);

  if (resultat.creer && resultat.etat) {
    const pris = await db.conversationWhatsapp.updateMany({ where: { telephone, etape: "confirmation" }, data: { etape: "envoi" } });
    if (pris.count !== 1) {
      await sauver(telephone, resultat.etat);
      return ["Je n'ai pas pu envoyer tout de suite. Réponds encore OUI pour confirmer."];
    }
    try {
      const cree = await enregistrer(resultat.creer, telephone);
      if (!cree.ok) {
        const etatErr: EtatWhatsapp = { ...resultat.etat, etape: cree.etape, depuis: Date.now() };
        await sauver(telephone, etatErr);
        return [cree.message, question(etatErr, { ...ctx, maintenant: Date.now() })];
      }
      await db.conversationWhatsapp.delete({ where: { telephone } });
      console.info(`Demande WhatsApp ${cree.numero}`);
      return [`Demande ${cree.numero} envoyée. L'IFT la verra dans son espace. Tu peux la suivre sur le site, dans ta communauté.`];
    } catch (e) {
      console.error("Demande WhatsApp :", e instanceof Error ? e.message : e);
      await sauver(telephone, { ...resultat.etat, etape: "confirmation", depuis: Date.now() });
      return ["La demande n'a pas pu être enregistrée. Réponds OUI pour réessayer, ou STOP pour arrêter."];
    }
  }

  if (!resultat.etat) await db.conversationWhatsapp.deleteMany({ where: { telephone } });
  else await sauver(telephone, resultat.etat);
  return avecEclaircissement(texte, resultat.reponses);
}
