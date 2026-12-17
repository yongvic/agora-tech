"use client";

import { useState } from "react";
import Link from "next/link";
import { Monogramme } from "@/components/ui";
import { accentCommunaute } from "@/lib/identite-communaute";
import { logoCommunaute } from "@/lib/terrain";

type CommunauteCarte = {
  slug: string; nom: string; description: string; themes: string[]; logo?: string | null; couleurAccent?: string | null;
  membres?: number; mode?: "libre" | "validation";
  prochain?: { slug: string; titre: string; debut: Date; format: string };
};

const initiales = (nom: string) => nom.trim().split(/\s+/).filter(mot => /^[\p{L}\d]/u.test(mot)).slice(0, 2).map(mot => mot[0]).join("").toUpperCase();
const dateCourte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Lome", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const cleTheme = (theme: string) => theme.trim().toLocaleLowerCase("fr");

export function CarteCommunaute({ c, grande = false }: { c: CommunauteCarte; grande?: boolean }) {
  const accent = accentCommunaute(c.couleurAccent);
  const href = `/communautes/${c.slug}`;
  return (
    <article className={`flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-trait bg-surface shadow-carte motion-safe:transition-shadow hover:shadow-haute ${grande ? "sm:col-span-2 lg:row-span-2" : ""}`}>
      <div aria-hidden className={`relative overflow-hidden bg-bloc ${grande ? "h-32 lg:min-h-48 lg:flex-1" : "h-24"}`} style={{ backgroundImage: `repeating-linear-gradient(130deg, transparent 0 16px, ${accent}44 16px 18px)` }}>
        <span className="absolute -right-10 -top-16 size-64 rounded-full border-[30px] opacity-85" style={{ borderColor: accent }} />
        <span className="absolute bottom-2 left-8 size-16 rounded-full opacity-50" style={{ backgroundColor: accent }} />
      </div>
      <div className="relative flex flex-1 flex-col p-5 pt-8">
        <div className="absolute -top-7 left-5 rounded-2xl border-4 border-surface" aria-hidden><Monogramme texte={initiales(c.nom)} logo={logoCommunaute(c)} /></div>
        <p className="etiquette">{c.themes.join(" · ")}</p>
        <h3 className={`mt-2 break-words font-titre font-extrabold uppercase leading-none ${grande ? "text-4xl" : "text-2xl"}`}><Link href={href} className="hover:text-lien hover:underline">{c.nom}</Link></h3>
        <p className="mt-3 line-clamp-2 text-sm text-encre-2">{c.description}</p>
        {c.prochain && (
          <div className="mt-4 rounded-lg border-s-4 bg-fond px-3 py-2" style={{ borderColor: accent }}>
            <p className="text-xs font-semibold text-encre-2"><time dateTime={c.prochain.debut.toISOString()}>{dateCourte.format(c.prochain.debut)}</time> · {c.prochain.format}</p>
            <Link href={`/evenements/${c.prochain.slug}`} className="inline-flex min-h-8 items-center text-sm font-bold text-lien hover:underline">{c.prochain.titre}</Link>
          </div>
        )}
        {c.membres !== undefined && !c.prochain && <p className="mt-3 text-sm text-encre-2">Aucun rendez-vous annoncé</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          {c.membres !== undefined && <span className="text-sm font-semibold text-encre-2">{c.membres} {c.membres === 1 ? "membre" : "membres"}</span>}
          <Link href={`${href}#adhesion`} aria-label={`${c.mode === "validation" ? "Demander à rejoindre" : "Adhérer à"} ${c.nom}`} className="inline-flex min-h-11 items-center rounded-full bg-laterite px-4 text-sm font-bold text-white">{c.mode === "validation" ? "Demander à rejoindre" : "Adhérer"}</Link>
        </div>
      </div>
    </article>
  );
}

export function GrilleCommunautes({ communautes, filtres = false }: { communautes: CommunauteCarte[]; filtres?: boolean }) {
  const [theme, choisirTheme] = useState("");
  const themes = [...new Map(communautes.flatMap(c => c.themes).filter(t => t.trim()).map(t => [cleTheme(t), t.trim()])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const liste = !theme ? communautes : communautes.filter(c => c.themes.some(t => cleTheme(t) === theme));
  const options = [["", "Tous"], ...themes];
  return <>
    {filtres && <>
      <fieldset className="mb-4">
        <legend className="mb-2 text-sm font-semibold text-encre-2">Filtrer par thème</legend>
        <div className="flex flex-wrap gap-2">{options.map(([cle, libelle]) => <button type="button" key={cle} onClick={() => choisirTheme(cle)} aria-pressed={theme === cle} className={`min-h-11 rounded-full border px-4 text-sm font-bold ${theme === cle ? "border-bloc bg-bloc text-white" : "border-encre-2 bg-surface hover:bg-ift-doux"}`}>{libelle}</button>)}</div>
      </fieldset>
      <p role="status" className="mb-4 text-sm text-encre-2">{liste.length} {liste.length === 1 ? "communauté affichée" : "communautés affichées"}</p>
    </>}
    <div className="grid auto-rows-auto gap-4 sm:grid-cols-2 lg:grid-cols-3">{liste.map((c, i) => <CarteCommunaute key={c.slug} c={c} grande={i === 0 && liste.length > 3} />)}</div>
  </>;
}
