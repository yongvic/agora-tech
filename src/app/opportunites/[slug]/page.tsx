import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Echeance } from "@/components/opportunites";
import { maintenantMs } from "@/lib/evenements";
import { opportunitePublique, TYPES_OPPORTUNITE, type TypeOpportunite } from "@/lib/opportunites";

export async function generateMetadata(props: PageProps<"/opportunites/[slug]">): Promise<Metadata> {
  const o = await opportunitePublique((await props.params).slug);
  return o ? { title: o.titre, description: o.description.slice(0, 160) } : { title: "Opportunité" };
}

export default function PageOpportunite(props: PageProps<"/opportunites/[slug]">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10">
        <Link href="/opportunites" className="etiquette">
          ← Opportunités
        </Link>
        <Suspense fallback={<Chargement lignes={4} />}>
          <Contenu params={props.params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: { params: PageProps<"/opportunites/[slug]">["params"] }) {
  const o = await opportunitePublique((await params).slug);
  if (!o) notFound();
  await io(); // « J-3 » dépend du jour
  return (
    <article className="mt-4">
      <span className="etiquette">{TYPES_OPPORTUNITE[o.type as TypeOpportunite] ?? o.type}</span>
      <h1 className="titre mt-2 text-4xl">{o.titre}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Echeance dateLimite={o.dateLimite} maintenant={maintenantMs()} />
        <span className="text-sm text-encre-2">{o.partenaire ? `Publiée par ${o.partenaire.nom}` : "Publiée par l'Institut français du Togo"}</span>
      </div>
      {o.themes.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {o.themes.map((t) => (
            <li key={t} className="rounded-full bg-surface px-3 py-1 font-mono text-xs">
              {t}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-[15px] leading-relaxed whitespace-pre-line">{o.description}</p>
      {o.lien && (
        <a href={o.lien} target="_blank" rel="noopener noreferrer nofollow" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-laterite px-6 font-bold text-white">
          Candidater
        </a>
      )}
    </article>
  );
}
