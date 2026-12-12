import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { initiales } from "@/lib/communautes";
import { intervenantsPublics } from "@/lib/intervenants";

export const metadata: Metadata = { title: "Intervenants", description: "Les personnes qui animent les ateliers et conférences tech à l'Institut français du Togo." };

export default function PageIntervenants() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Annuaire</p>
        <h1 className="titre mt-1 text-4xl">
          Les <em>intervenants</em>
        </h1>
        <p className="mt-3 max-w-2xl text-encre-2">
          Celles et ceux qui animent les ateliers et les conférences des communautés. Chaque fiche est publiée avec l&apos;accord de la personne, qui peut la retirer à tout moment.
        </p>
        <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
          <Liste />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Liste() {
  const liste = await intervenantsPublics();
  if (!liste.length) {
    return (
      <Carte className="mt-6 p-6">
        <p className="text-encre-2">Les premières fiches arrivent bientôt : les communautés invitent leurs intervenants à rejoindre l&apos;annuaire.</p>
      </Carte>
    );
  }
  return (
    <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {liste.map((i) => (
        <li key={i.slug}>
          <Link href={`/intervenants/${i.slug}`} className="grid h-full grid-cols-[48px_1fr] gap-3 rounded-carte bg-surface p-4 shadow-carte transition-transform hover:-translate-y-0.5">
            <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-bloc font-titre text-lg font-extrabold text-sur-bloc">
              {initiales(i.nom)}
            </span>
            <span className="min-w-0">
              <b className="block">{i.nom}</b>
              {i.fonction && <span className="block truncate text-sm text-encre-2">{i.fonction}</span>}
              <span className="etiquette mt-1 block">{i.sujets.slice(0, 3).join(" · ")}</span>
              {i._count.evenements > 0 && (
                <span className="mt-1 block text-xs text-encre-2">
                  {i._count.evenements} intervention{i._count.evenements > 1 ? "s" : ""} à l&apos;IFT
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
