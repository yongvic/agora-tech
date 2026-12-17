"use client";

import { useState } from "react";
import Link from "next/link";
import { Monogramme } from "@/components/ui";

type CommunauteCarte = { slug: string; nom: string; description: string; themes: string[]; logo?: string | null; couleurAccent?: string | null };

const initiales = (nom: string) => nom.split(/\s+/).slice(0, 2).map((mot) => mot[0]).join("").toUpperCase();

export function CarteCommunaute({ c, grande = false }: { c: CommunauteCarte; grande?: boolean }) {
  const accent = c.couleurAccent ?? "#1E73BE";
  return (
    <article className={`group relative flex min-h-72 flex-col overflow-hidden rounded-[24px] border border-trait bg-surface shadow-carte transition-transform hover:-translate-y-1 ${grande ? "sm:col-span-2 lg:row-span-2" : ""}`}>
      <div aria-hidden className={`relative overflow-hidden bg-bloc ${grande ? "min-h-48 flex-1" : "h-24"}`}>
        <span className="absolute -right-10 -top-16 size-64 rounded-full border-[30px] opacity-70" style={{ borderColor: accent }} />
        <span className="absolute bottom-2 left-8 size-16 rounded-full bg-ciel opacity-40" />
      </div>
      <div className="relative flex flex-1 flex-col p-5 pt-8">
        <div className="absolute -top-6 left-5 rounded-2xl border-4 border-surface"><Monogramme texte={initiales(c.nom)} logo={c.logo} /></div>
        <p className="etiquette">{c.themes.join(" · ")}</p>
        <h3 className={`mt-2 font-titre font-extrabold uppercase leading-none ${grande ? "text-4xl" : "text-2xl"}`}><Link href={`/communautes/${c.slug}`} className="after:absolute after:inset-0">{c.nom}</Link></h3>
        <p className="mt-3 line-clamp-2 text-sm text-encre-2">{c.description}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5"><span className="text-sm font-bold text-lien">Découvrir la communauté →</span><Link href={`/communautes/${c.slug}#adhesion`} className="relative z-10 inline-flex min-h-11 items-center rounded-full bg-laterite px-4 text-sm font-bold text-white">Adhérer</Link></div>
      </div>
    </article>
  );
}

export function GrilleCommunautes({ communautes, filtres = false }: { communautes: CommunauteCarte[]; filtres?: boolean }) {
  const [theme, choisirTheme] = useState("Tous");
  const themes = ["Tous", ...new Set(communautes.flatMap((c) => c.themes))];
  const liste = theme === "Tous" ? communautes : communautes.filter((c) => c.themes.includes(theme));
  return <>
    {filtres && <div aria-label="Filtrer les communautés par thème" className="mb-6 flex flex-wrap gap-2">{themes.map((t) => <button key={t} onClick={() => choisirTheme(t)} aria-pressed={theme === t} className={`min-h-11 rounded-full px-4 text-sm font-bold ${theme === t ? "bg-laterite text-white" : "border border-trait bg-surface"}`}>{t}</button>)}</div>}
    <p aria-live="polite" className="sr-only">{liste.length} communautés affichées</p>
    <div className="grid auto-rows-auto gap-4 sm:grid-cols-2 lg:grid-cols-3">{liste.map((c, i) => <CarteCommunaute key={c.slug} c={c} grande={i === 0 && liste.length > 3} />)}</div>
  </>;
}
