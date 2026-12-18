"use server";

import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { appliquerDecision, communauteGeree, questionsAdhesion } from "@/lib/adhesions";
import { ACCENTS_IFT } from "@/lib/identite-communaute";
import { TAG_COMMUNAUTES, tagCommunaute } from "@/lib/communautes";

function rafraichir(slug?: string) {
  if (slug) {
    updateTag(tagCommunaute(slug));
    revalidatePath(`/communautes/${slug}`);
  }
  revalidatePath("/communautes");
  revalidatePath("/communaute", "layout");
  revalidatePath("/mon-espace");
}

export async function reglerAdhesion(formData: FormData) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("communauteId") ?? "");
  const mode = formData.get("mode");
  if (mode !== "libre" && mode !== "validation") return;
  const accent = formData.get("accent");
  if (accent !== "" && !ACCENTS_IFT.some(c => c === accent)) return;
  const frequence = String(formData.get("frequence") ?? "").trim().slice(0, 100) || null;
  const questions = questionsAdhesion([0, 1, 2].map(n => formData.get(`question-${n}`)));
  const rows = await db.communaute.updateManyAndReturn({
    where: { ...communauteGeree(id, user.id, role), statut: "validee" },
    data: { modeAdhesion: mode, questionsAdhesion: questions, couleurAccent: accent ? String(accent) : null, frequence },
    select: { slug: true },
  });
  if (!rows.length) return;
  updateTag(TAG_COMMUNAUTES);
  rafraichir(rows[0].slug);
}

// Décision sur une ou plusieurs adhésions (refonte du 18/12).
// Un bouton de ligne envoie « cible » = « userId|décision » ; les boutons groupés envoient une décision
// pour toutes les cases cochées (« userId »). Chaque décision passe par appliquerDecision (droits vérifiés).
export async function deciderMembres(formData: FormData) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("communauteId") ?? "");
  const cible = String(formData.get("cible") ?? "");
  let paires: [string, string][];
  if (cible) {
    const [membre, decision] = cible.split("|");
    paires = [[membre ?? "", decision ?? ""]];
  } else {
    const decision = String(formData.get("decision") ?? "");
    if (decision !== "membre" && decision !== "refusee") return;
    paires = [...new Set(formData.getAll("userId").map(String))].slice(0, 200).map((u) => [u, decision]);
  }
  let total = 0;
  for (const [membre, decision] of paires) total += (await appliquerDecision(id, user.id, role, membre, decision)).count;
  if (!total) return;
  const c = await db.communaute.findUnique({ where: { id }, select: { slug: true } });
  rafraichir(c?.slug);
}
