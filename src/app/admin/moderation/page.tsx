import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { mettreAJourResume } from "@/lib/avis-ia";
import { db } from "@/lib/db";
import { jourCourt, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";

export const metadata: Metadata = { title: "Modération · Admin" };

// Masquer ou rétablir un avis (l'avis masqué ne compte plus dans la note publique).
async function basculerAvis(formData: FormData) {
  "use server";
  await exigerRole("admin_ift");
  const id = String(formData.get("id") ?? "");
  const avis = await db.avis.findUnique({ where: { id }, select: { masque: true, evenementId: true, evenement: { select: { slug: true } } } });
  if (!avis) return;
  // La décision de l'IFT remplace le signalement de l'IA.
  await db.avis.update({ where: { id }, data: { masque: !avis.masque, signaleIA: false } });
  // Un avis masqué ne doit plus transparaître dans « Ce que les participants ont retenu » : le résumé
  // est retiré tout de suite, puis refait sans lui (si l'IA est disponible).
  if (!avis.masque) await db.evenement.update({ where: { id: avis.evenementId }, data: { resumeAvis: null, resumeAvisLe: null, resumeAvisNb: null } });
  updateTag(TAG_EVENEMENTS);
  updateTag(tagEvenement(avis.evenement.slug));
  revalidatePath("/admin/moderation");
  after(async () => {
    try {
      if (await mettreAJourResume(avis.evenementId)) {
        revalidateTag(TAG_EVENEMENTS, { expire: 0 });
        revalidateTag(tagEvenement(avis.evenement.slug), { expire: 0 });
      }
    } catch (e) {
      console.error("Résumé des avis :", e);
    }
  });
}

// A-13 Modération des avis : l'IA masque d'office les commentaires douteux, l'IFT tranche (signalés en tête).
export default function PageModeration() {
  return (
    <>
      <p className="etiquette">Animation</p>
      <h1 className="titre mt-1 text-3xl">
        <em>Modération</em> des avis
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const avis = await db.avis.findMany({
    where: { commentaire: { not: null } },
    orderBy: [{ signaleIA: "desc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      note: true,
      commentaire: true,
      masque: true,
      signaleIA: true,
      motifIA: true,
      createdAt: true,
      user: { select: { name: true, email: true } },
      evenement: { select: { titre: true, slug: true } },
    },
  });
  return (
    <div className="mt-6 grid gap-3">
      {avis.length === 0 && (
        <Carte className="p-5">
          <p className="text-sm text-encre-2">Aucun avis avec commentaire pour l&apos;instant.</p>
        </Carte>
      )}
      {avis.map((a) => (
        <Carte key={a.id} className={`grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:items-start ${a.masque ? "border-[1.5px] border-dashed border-trait !bg-fond" : ""}`}>
          <div className="min-w-0">
            <p className="etiquette">
              {jourCourt(a.createdAt)} · <Link href={`/evenements/${a.evenement.slug}`} className="text-lien underline underline-offset-2">{a.evenement.titre}</Link> · {a.note}/5
              {a.masque && <b className="ml-1 rounded-full bg-bloc px-2 py-0.5 text-sur-bloc">Masqué</b>}
            </p>
            {a.signaleIA && (
              <p className="mt-1 inline-block rounded-full bg-alerte-doux px-2.5 py-0.5 text-xs font-bold">
                Signalé par l&apos;IA : {a.motifIA ?? "à vérifier"}. Rétablis-le s&apos;il est acceptable.
              </p>
            )}
            <p className="mt-1 text-sm">{a.commentaire}</p>
            <p className="mt-1 text-xs text-encre-2">{a.user.name} · {a.user.email}</p>
          </div>
          <form action={basculerAvis}>
            <input type="hidden" name="id" value={a.id} />
            <button type="submit" className={`min-h-11 rounded-full px-4 text-sm font-bold ${a.masque ? "bg-bloc text-sur-bloc" : "text-danger"}`}>
              {a.masque ? "Rétablir" : "Masquer"}
            </button>
          </form>
        </Carte>
      ))}
    </div>
  );
}
