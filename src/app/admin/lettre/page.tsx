import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { preparerLettre } from "@/lib/canaux/lettre";
import { iaActive } from "@/lib/ia/gemini";
import { db } from "@/lib/db";
import { jourLong } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { BoutonAction } from "../canaux/bouton";
import { FormulaireLettre } from "./formulaire";

export const metadata: Metadata = { title: "Lettre d'info · Admin" };

const STATUT: Record<string, string> = { brouillon: "Brouillon", validee: "Validée", envoyee: "Envoyée" };

async function preparer() {
  "use server";
  await exigerRole("admin_ift");
  await preparerLettre(Date.now());
  revalidatePath("/admin/lettre");
}

export default function PageLettre({ searchParams }: { searchParams: Promise<{ envoyee?: string }> }) {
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
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: { searchParams: Promise<{ envoyee?: string }> }) {
  await exigerRole("admin_ift");
  const envoyee = (await searchParams).envoyee;
  const [lettres, abonnes] = await Promise.all([
    db.lettreInfo.findMany({ orderBy: { semaine: "desc" }, take: 12 }),
    db.user.count({ where: { lettreInfo: true, emailVerified: true } }),
  ]);
  const brouillon = lettres.find((l) => l.statut !== "envoyee");

  return (
    <>
      {envoyee !== undefined && /^\d+$/.test(envoyee) && (
        <p role="status" className="mt-6 rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          Lettre envoyée à {envoyee} abonné{Number(envoyee) > 1 ? "s" : ""}.
        </p>
      )}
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
          <FormulaireLettre id={brouillon.id} sujet={brouillon.sujet} contenu={brouillon.contenu} abonnes={abonnes} ia={iaActive} />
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
