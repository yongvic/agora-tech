import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { jourLong, maintenantMs, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { intervenantPublic } from "@/lib/intervenants";
import { FicheIntervenant } from "../fiche";

export async function generateMetadata({ params }: PageProps<"/intervenants/[slug]">): Promise<Metadata> {
  const i = await intervenantPublic((await params).slug);
  return i ? { title: i.nom, description: (i.fonction ?? i.bio).slice(0, 160) } : { title: "Intervenant introuvable" };
}

export default function PageIntervenant({ params }: PageProps<"/intervenants/[slug]">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-10">
        <Suspense fallback={<Chargement />}>
          <Contenu params={params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/intervenants/[slug]">, "params">) {
  const i = await intervenantPublic((await params).slug);
  if (!i) notFound();
  await io();
  const maintenant = maintenantMs();
  const aVenir = i.evenements.filter((e) => e.fin.getTime() >= maintenant).reverse();
  const passes = i.evenements.filter((e) => e.fin.getTime() < maintenant);
  return (
    <>
      <Link href="/intervenants" className="inline-flex min-h-11 items-center text-sm font-bold text-lien">
        ← Tous les intervenants
      </Link>
      <div className="mt-2">
        <FicheIntervenant i={{ ...i, liens: (i.liens ?? {}) as Record<string, string> }} titre="h1" />
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        {i.communaute && STATUTS_ORGANISATRICE.includes(i.communaute.statut) && (
          <span>
            Proposé par{" "}
            <Link href={`/communautes/${i.communaute.slug}`} className="font-bold text-lien">
              {i.communaute.nom}
            </Link>
          </span>
        )}
        {i.note && (
          <span className="font-mono text-xs font-semibold uppercase">
            Note « intervenants » : {String(i.note.moyenne).replace(".", ",")} / 5 · {i.note.avis} avis vérifiés
          </span>
        )}
      </div>
      {[
        ["À venir", aVenir],
        ["Interventions passées", passes],
      ].map(([titre, liste]) =>
        (liste as typeof aVenir).length ? (
          <section key={titre as string} className="mt-8">
            <h2 className="titre text-xl">{titre as string}</h2>
            <ul className="mt-3 grid gap-2">
              {(liste as typeof aVenir).map((e) => (
                <li key={e.slug}>
                  <Link href={`/evenements/${e.slug}`} className="block rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
                    <span className="etiquette">
                      {jourLong(e.debut)} · {e.communaute.nom}
                    </span>
                    <b className="block">{e.titre}</b>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}
      {!i.evenements.length && (
        <Carte className="mt-8 p-5">
          <p className="text-sm text-encre-2">Ses interventions à l&apos;IFT apparaîtront ici.</p>
        </Carte>
      )}
    </>
  );
}
