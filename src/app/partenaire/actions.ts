"use server";

import { revalidatePath, updateTag } from "next/cache";
import { TAG_OPPORTUNITES } from "@/lib/opportunites";
import { deposerEtEnvoyer } from "@/lib/canaux/envoi";
import { messagesAdmins } from "@/lib/canaux/notifications";
import { db } from "@/lib/db";
import { schemaPartenaire, schemaProposition, TYPES_SOUTIEN } from "@/lib/partenaires";
import { exigerRole } from "@/lib/session";
import { origineSite } from "@/lib/site";

export type EtatPartenaire = { ok?: boolean; erreurs?: Record<string, string>; message?: string };

const erreursDe = (issues: { path: PropertyKey[]; message: string }[]) => {
  const e: Record<string, string> = {};
  for (const i of issues) e[String(i.path[0])] ??= i.message;
  return e;
};

// Candidature d'une organisation : le compte devient partenaire après validation par l'IFT (série 6).
export async function candidaterPartenaire(_e: EtatPartenaire, formData: FormData): Promise<EtatPartenaire> {
  const { user } = await exigerRole("participant", "responsable", "partenaire", "admin_ift");
  const r = schemaPartenaire.safeParse(Object.fromEntries(formData));
  if (!r.success) return { erreurs: erreursDe(r.error.issues), message: "Vérifie les champs signalés." };
  const existant = await db.partenaire.findUnique({ where: { userId: user.id }, select: { statut: true } });
  if (existant && existant.statut !== "refuse") return { message: "Une candidature existe déjà pour ce compte." };
  const data = { ...r.data, siteWeb: r.data.siteWeb ?? null, statut: "candidature" as const, traiteLe: null };
  await db.partenaire.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  try {
    await deposerEtEnvoyer(
      await messagesAdmins(`partenaire:${user.id}:${Date.now()}`, {
        sujet: `Nouveau partenaire candidat : ${r.data.nom}`,
        titre: "Nouvelle candidature de partenaire",
        paragraphes: [`${r.data.nom} (${r.data.secteur}) demande à rejoindre l'espace partenaires.`],
        bouton: { texte: "Examiner", url: `${origineSite()}/admin/partenaires` },
      }),
    );
  } catch (e) {
    console.error("Notification partenaire :", e);
  }
  revalidatePath("/partenaire/devenir");
  return { ok: true };
}

async function partenaireValide() {
  const { user } = await exigerRole("partenaire", "responsable", "admin_ift");
  const p = await db.partenaire.findUnique({ where: { userId: user.id }, select: { id: true, nom: true, statut: true } });
  return p?.statut === "valide" ? { ...p, email: user.email } : null;
}

// Proposition de soutien à une communauté. L'IFT n'en est pas informé (série 6).
export async function proposerSoutien(_e: EtatPartenaire, formData: FormData): Promise<EtatPartenaire> {
  const p = await partenaireValide();
  if (!p) return { message: "Votre compte partenaire doit d'abord être validé." };
  const r = schemaProposition.safeParse(Object.fromEntries(formData));
  if (!r.success) return { erreurs: erreursDe(r.error.issues), message: "Vérifie les champs signalés." };
  const c = await db.communaute.findFirst({ where: { id: r.data.communauteId, statut: "validee" }, select: { id: true, nom: true } });
  if (!c) return { erreurs: { communauteId: "Communauté introuvable." } };
  // Une seule proposition en attente par communauté, pour éviter les relances en boucle.
  const enAttente = await db.propositionSoutien.count({ where: { partenaireId: p.id, communauteId: c.id, statut: "envoyee" } });
  if (enAttente > 0) return { message: `Une proposition à ${c.nom} attend déjà sa réponse.` };
  await db.propositionSoutien.create({ data: { partenaireId: p.id, communauteId: c.id, type: r.data.type, message: r.data.message } });

  const responsables = await db.responsableCommunaute.findMany({ where: { communauteId: c.id }, select: { user: { select: { id: true, email: true, name: true } } } });
  try {
    await deposerEtEnvoyer(
      responsables.map(({ user: u }) => ({
        cle: `soutien:${p.id}:${c.id}:${u.id}:${Date.now()}`,
        destinataire: u.email,
        contenu: {
          sujet: `${p.nom} propose de soutenir ${c.nom}`,
          titre: "Une proposition de soutien",
          paragraphes: [`Bonjour ${u.name.split(" ")[0]},`, `${p.nom} propose à ${c.nom} : ${TYPES_SOUTIEN[r.data.type].toLowerCase()}.`, `« ${r.data.message} »`, "Acceptez pour échanger vos coordonnées, ou déclinez."],
          bouton: { texte: "Répondre", url: `${origineSite()}/communaute#propositions` },
        },
      })),
    );
  } catch (e) {
    console.error("Notification soutien :", e);
  }
  revalidatePath("/partenaire");
  return { ok: true };
}

// Réponse de la communauté. Si elle accepte, chacun reçoit les coordonnées de l'autre par email (série 15).
export async function repondreProposition(formData: FormData) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("id") ?? "");
  const reponse = formData.get("reponse") === "accepter" ? "acceptee" : "declinee";
  const prop = await db.propositionSoutien.findFirst({
    where: { id, statut: "envoyee", ...(role === "admin_ift" ? {} : { communaute: { responsables: { some: { userId: user.id } } } }) },
    select: {
      id: true,
      type: true,
      communaute: { select: { nom: true, contactNom: true, contactEmail: true } },
      partenaire: { select: { nom: true, user: { select: { name: true, email: true } } } },
    },
  });
  if (!prop) return;
  await db.propositionSoutien.update({ where: { id: prop.id }, data: { statut: reponse, reponduLe: new Date() } });
  const { communaute: c, partenaire: p } = prop;
  const messages =
    reponse === "acceptee"
      ? [
          {
            cle: `soutien-accepte:${prop.id}:partenaire`,
            destinataire: p.user.email,
            contenu: {
              sujet: `${c.nom} accepte votre proposition`,
              titre: "Proposition acceptée",
              paragraphes: [`${c.nom} accepte votre proposition (${TYPES_SOUTIEN[prop.type as keyof typeof TYPES_SOUTIEN]?.toLowerCase() ?? prop.type}).`, `Contact : ${c.contactNom}, ${c.contactEmail}.`, "La suite se passe directement entre vous."],
            },
          },
          {
            cle: `soutien-accepte:${prop.id}:communaute`,
            destinataire: user.email,
            contenu: {
              sujet: `Coordonnées de ${p.nom}`,
              titre: "Vous pouvez échanger",
              paragraphes: [`Vous avez accepté la proposition de ${p.nom}.`, `Contact : ${p.user.name}, ${p.user.email}.`, "Il a aussi reçu les coordonnées de votre communauté."],
            },
          },
        ]
      : [
          {
            cle: `soutien-decline:${prop.id}`,
            destinataire: p.user.email,
            contenu: { sujet: `Réponse de ${c.nom}`, titre: "Proposition déclinée", paragraphes: [`${c.nom} a décliné votre proposition pour le moment. Merci de votre intérêt.`] },
          },
        ];
  try {
    await deposerEtEnvoyer(messages);
  } catch (e) {
    console.error("Notification réponse soutien :", e);
  }
  revalidatePath("/communaute", "layout");
}

// Décision de l'IFT sur une candidature de partenaire.
export async function deciderPartenaire(formData: FormData) {
  await exigerRole("admin_ift");
  const id = String(formData.get("id") ?? "");
  const valider = formData.get("decision") === "valider";
  const p = await db.partenaire.findUnique({ where: { id }, select: { id: true, nom: true, userId: true, user: { select: { role: true, email: true, name: true } } } });
  if (!p) return;
  await db.$transaction([
    db.partenaire.update({ where: { id }, data: { statut: valider ? "valide" : "refuse", traiteLe: new Date() } }),
    // Accès retiré : ses opportunités ne restent pas publiées au nom de l'IFT.
    ...(valider ? [] : [db.opportunite.updateMany({ where: { partenaireId: id, statut: "publiee" }, data: { statut: "retiree" } })]),
    // Seul un simple participant devient « partenaire » (et y revient en cas de retrait) : un responsable de
    // communauté ou un admin garde son rôle, et accède quand même à l'espace partenaire grâce à son profil validé.
    ...(valider && p.user.role === "participant"
      ? [db.user.update({ where: { id: p.userId }, data: { role: "partenaire" } })]
      : !valider && p.user.role === "partenaire"
        ? [db.user.update({ where: { id: p.userId }, data: { role: "participant" } })]
        : []),
  ]);
  try {
    await deposerEtEnvoyer([
      {
        cle: `partenaire-decision:${p.id}:${valider ? "valide" : "refuse"}:${Date.now()}`,
        destinataire: p.user.email,
        contenu: valider
          ? { sujet: "Votre espace partenaire est ouvert", titre: "Bienvenue parmi les partenaires", paragraphes: [`${p.nom} est validé par l'Institut français du Togo. Reconnectez-vous pour accéder à l'espace partenaires.`], bouton: { texte: "Ouvrir l'espace", url: `${origineSite()}/partenaire` } }
          : { sujet: "Votre candidature de partenaire", titre: "Candidature non retenue", paragraphes: [`La candidature de ${p.nom} n'a pas été retenue pour le moment.`] },
      },
    ]);
  } catch (e) {
    console.error("Notification décision partenaire :", e);
  }
  if (!valider) updateTag(TAG_OPPORTUNITES);
  revalidatePath("/admin/partenaires");
}
