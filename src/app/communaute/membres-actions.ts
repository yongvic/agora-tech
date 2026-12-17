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
  revalidatePath("/communaute");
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

export async function deciderMembre(formData: FormData) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = String(formData.get("communauteId") ?? "");
  const membre = String(formData.get("userId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const resultat = await appliquerDecision(id, user.id, role, membre, decision);
  if (!resultat.count) return;
  const c = await db.communaute.findUnique({ where: { id }, select: { slug: true } });
  rafraichir(c?.slug);
}
