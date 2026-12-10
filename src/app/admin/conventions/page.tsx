import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte, LienPilule } from "@/components/ui";
import { BadgeConvention } from "@/components/conventions";
import { joursRestants, statutAffiche, type StatutAffiche } from "@/lib/conventions";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";

export const metadata: Metadata = { title: "Conventions · Admin" };

const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// A-06 Conventions : la plus proche de son échéance en haut.
export default function PageConventions() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiquette">Écosystème</p>
          <h1 className="titre mt-1 text-3xl">
            <em>Conventions</em>
          </h1>
        </div>
        <LienPilule href="/admin/conventions/nouvelle">Nouvelle convention</LienPilule>
      </div>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const maintenant = maintenantMs();
  const conventions = await db.convention.findMany({
    orderBy: { dateEcheance: "asc" },
    select: {
      numero: true,
      objet: true,
      statut: true,
      dateEffet: true,
      dateEcheance: true,
      communaute: { select: { nom: true } },
      _count: { select: { engagements: true } },
    },
  });
  if (conventions.length === 0) {
    return <Carte className="mt-6 p-6 text-sm text-encre-2">Aucune convention enregistrée pour l&apos;instant.</Carte>;
  }
  const ordre: Record<StatutAffiche, number> = { a_renouveler: 0, expiree: 1, active: 2, brouillon: 3, resiliee: 4 };
  const lignes = conventions
    .map((c) => ({ ...c, affiche: statutAffiche(c, maintenant) }))
    .sort((a, b) => ordre[a.affiche] - ordre[b.affiche]);

  return (
    <Carte className="mt-6 overflow-x-auto">
      <table className="w-full min-w-[680px] text-sm">
        <thead>
          <tr className="text-left">
            <th className="etiquette px-4 py-2.5">N°</th>
            <th className="etiquette px-4 py-2.5">Communauté et objet</th>
            <th className="etiquette px-4 py-2.5">Période</th>
            <th className="etiquette px-4 py-2.5">Statut</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((c) => {
            const reste = joursRestants(c.dateEcheance, maintenant);
            return (
              <tr key={c.numero} className="border-t border-trait">
                <td className="px-4 py-3 font-mono text-xs">C-{String(c.numero).padStart(3, "0")}</td>
                <td className="px-4 py-3">
                  <Link href={`/admin/conventions/${c.numero}`} className="font-semibold">
                    {c.communaute.nom}
                  </Link>
                  <span className="block text-encre-2">{c.objet}</span>
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {jour.format(c.dateEffet)} → {jour.format(c.dateEcheance)}
                  {c.affiche === "a_renouveler" && <span className="block font-semibold text-laterite">dans {reste} jour{reste > 1 ? "s" : ""}</span>}
                </td>
                <td className="px-4 py-3">
                  <BadgeConvention statut={c.affiche} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Carte>
  );
}
