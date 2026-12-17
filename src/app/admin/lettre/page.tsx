import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { z } from "zod";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { avecIntroIA, envoyerLettre, preparerLettre } from "@/lib/canaux/lettre";
import { iaActive } from "@/lib/ia/gemini";
import { db } from "@/lib/db";
import { jourLong } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { BoutonAction } from "../canaux/bouton";

export const metadata: Metadata = { title: "Lettre d'info · Admin" };

const STATUT: Record<string, string> = { brouillon: "Brouillon", validee: "Validée", envoyee: "Envoyée" };
const schema = z.object({ id: z.string().min(1), sujet: z.string().trim().min(5).max(150), contenu: z.string().trim().min(20).max(20000) });

async function preparer() {
  "use server";
  await exigerRole("admin_ift");
  await preparerLettre(Date.now());
  revalidatePath("/admin/lettre");
}

async function enregistrer(formData: FormData) {
  "use server";
  const { user } = await exigerRole("admin_ift");
  const r = schema.safeParse(Object.fromEntries(formData));
  if (!r.success) return;
  // Une lettre déjà envoyée ne change plus.
  await db.lettreInfo.updateMany({ where: { id: r.data.id, statut: { not: "envoyee" } }, data: { sujet: r.data.sujet, contenu: r.data.contenu } });
  if (formData.get("envoyer") === "oui") await envoyerLettre(r.data.id, user.id);
  revalidatePath("/admin/lettre");
}

// Réécrit l'accroche du brouillon avec l'IA, à partir de son contenu actuel (corrections comprises).
async function accrocheIA(formData: FormData) {
  "use server";
  await exigerRole("admin_ift");
  // Les corrections en cours sont d'abord enregistrées : l'IA part du texte affiché, pas de l'ancien brouillon.
  const r = schema.safeParse(Object.fromEntries(formData));
  if (r.success) await db.lettreInfo.updateMany({ where: { id: r.data.id, statut: { not: "envoyee" } }, data: { sujet: r.data.sujet, contenu: r.data.contenu } });
  const id = String(formData.get("id") ?? "");
  const lettre = await db.lettreInfo.findFirst({ where: { id, statut: { not: "envoyee" } }, select: { contenu: true } });
  if (!lettre) return;
  const contenu = await avecIntroIA(lettre.contenu);
  if (contenu) await db.lettreInfo.update({ where: { id }, data: { contenu } });
  revalidatePath("/admin/lettre");
}

export default function PageLettre() {
  return (
    <>
      <p className="etiquette">Animation</p>
      <h1 className="titre mt-1 text-3xl">
        Lettre <em>d&apos;info</em>
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-encre-2">
        Chaque lundi, le portail prépare un brouillon avec les événements des deux semaines à venir et les nouvelles communautés. Relis,
        corrige, puis envoie : seules les personnes abonnées dans leur passeport la reçoivent.
      </p>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const [lettres, abonnes] = await Promise.all([
    db.lettreInfo.findMany({ orderBy: { semaine: "desc" }, take: 12 }),
    db.user.count({ where: { lettreInfo: true, emailVerified: true } }),
  ]);
  const brouillon = lettres.find((l) => l.statut !== "envoyee");

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <span className="etiquette">
          {abonnes} abonné{abonnes > 1 ? "s" : ""}
        </span>
        {!brouillon && (
          <form action={preparer} className="ml-auto">
            <BoutonAction libelle="Préparer la lettre de cette semaine" enCours="Préparation…" />
          </form>
        )}
      </div>

      {brouillon && (
        <Carte className="mt-4 p-5">
          <span className="etiquette">
            Semaine du {jourLong(brouillon.semaine)} · {STATUT[brouillon.statut]}
          </span>
          <form action={enregistrer} className="mt-3 grid gap-3">
            <input type="hidden" name="id" value={brouillon.id} />
            <label className="grid gap-1.5">
              <span className="libelle">Objet</span>
              <input name="sujet" defaultValue={brouillon.sujet} className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3.5" />
            </label>
            <label className="grid gap-1.5">
              <span className="libelle">Texte (une ligne vide sépare les paragraphes)</span>
              <textarea name="contenu" defaultValue={brouillon.contenu} rows={16} className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-3 font-mono text-[13px]" />
            </label>
            <div className="flex flex-wrap gap-2">
              <BoutonAction libelle="Enregistrer" enCours="…" secondaire />
              {iaActive && (
                <button formAction={accrocheIA} type="submit" className="bouton-secondaire min-h-11 rounded-full px-5 text-sm font-bold">
                  Réécrire l&apos;accroche avec l&apos;IA
                </button>
              )}
              <button name="envoyer" value="oui" type="submit" className="min-h-11 rounded-full bg-laterite px-5 text-sm font-bold text-white">
                Valider et envoyer à {abonnes} abonné{abonnes > 1 ? "s" : ""}
              </button>
            </div>
          </form>
        </Carte>
      )}

      <Carte className="mt-6 p-5">
        <h2 className="titre text-lg">Lettres envoyées</h2>
        {lettres.filter((l) => l.statut === "envoyee").length === 0 ? (
          <p className="mt-2 text-sm text-encre-2">Aucune pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 grid gap-2 text-sm">
            {lettres
              .filter((l) => l.statut === "envoyee")
              .map((l) => (
                <li key={l.id} className="flex justify-between gap-3 border-t border-trait pt-2">
                  <span>{l.sujet}</span>
                  <span className="font-mono text-xs text-encre-2">{l.envoyeeLe ? jourLong(l.envoyeeLe) : ""}</span>
                </li>
              ))}
          </ul>
        )}
      </Carte>
    </>
  );
}
