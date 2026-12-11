"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

// ─── Navigation principale (décision UX du 11/12) ───────────────────────────
// Téléphone : barre du bas à 5 entrées, sous le pouce, toujours visible (public et espaces).
// Ordinateur : liens dans l'en-tête. Dans les deux cas, l'entrée de la page courante est marquée
// (couleur ET trait, pas la couleur seule) et annoncée aux lecteurs d'écran (aria-current).

const estActif = (chemin: string, href: string) => (href === "/" ? chemin === "/" : chemin === href || chemin.startsWith(`${href}/`));

type Entree = { href: string; libelle: string; icone: ReactNode; actifPour?: string[] };

const trait = "h-[22px] w-[22px] fill-none stroke-current stroke-[2] [stroke-linecap:round] [stroke-linejoin:round]";
const Icone = {
  accueil: (
    <svg viewBox="0 0 24 24" aria-hidden className={trait}>
      <path d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10" />
    </svg>
  ),
  agenda: (
    <svg viewBox="0 0 24 24" aria-hidden className={trait}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  ),
  communautes: (
    <svg viewBox="0 0 24 24" aria-hidden className={trait}>
      <circle cx="9" cy="9" r="3.2" />
      <circle cx="17" cy="10" r="2.5" />
      <path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M15 15.2c2.6-.4 4.7.9 5.5 3.8" />
    </svg>
  ),
  chercher: (
    <svg viewBox="0 0 24 24" aria-hidden className={trait}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4-4" />
    </svg>
  ),
  espace: (
    <svg viewBox="0 0 24 24" aria-hidden className={trait}>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c1-3.8 4-5.6 7.5-5.6s6.5 1.8 7.5 5.6" />
    </svg>
  ),
};

export function BarreBas({ espace }: { espace: { href: string; libelle: string; actifPour: string[] } }) {
  const chemin = usePathname();
  const entrees: Entree[] = [
    { href: "/", libelle: "Accueil", icone: Icone.accueil },
    { href: "/agenda", libelle: "Agenda", icone: Icone.agenda, actifPour: ["/evenements"] },
    { href: "/communautes", libelle: "Communautés", icone: Icone.communautes },
    { href: "/recherche", libelle: "Chercher", icone: Icone.chercher },
    { href: espace.href, libelle: espace.libelle, icone: Icone.espace, actifPour: espace.actifPour },
  ];
  return (
    <nav
      aria-label="Navigation principale"
      className="barre-bas fixed inset-x-0 bottom-0 z-40 border-t border-trait bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <ul className="grid grid-cols-5">
        {entrees.map((e) => {
          const actif = estActif(chemin, e.href) || (e.actifPour ?? []).some((p) => estActif(chemin, p));
          return (
            <li key={e.href}>
              <Link
                href={e.href}
                aria-current={actif ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[12px] font-semibold ${actif ? "text-lien" : "text-encre-2"}`}
              >
                {actif && <span aria-hidden className="absolute top-0 h-[3px] w-10 rounded-b-full bg-laterite" />}
                {e.icone}
                <span className="leading-none">{e.libelle}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Lien de l'en-tête (ordinateur) : marqué quand on est dans sa rubrique.
export function LienEntete({ href, children, actifPour = [], className = "" }: { href: string; children: ReactNode; actifPour?: string[]; className?: string }) {
  const chemin = usePathname();
  const actif = estActif(chemin, href) || actifPour.some((p) => estActif(chemin, p));
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`rounded-full px-4 py-2.5 underline-offset-[10px] ${actif ? "text-encre underline decoration-laterite decoration-2" : "text-encre-2 hover:text-encre"} ${className}`}
    >
      {children}
    </Link>
  );
}

// Onglets d'un espace connecté : toutes les rubriques auxquelles la personne a accès, la courante marquée.
export function OngletsEspace({ onglets }: { onglets: { href: string; libelle: string }[] }) {
  const chemin = usePathname();
  // L'onglet actif est le plus précis qui correspond (« Mon passeport » plutôt que « Mes événements »).
  const actif = [...onglets].sort((a, b) => b.href.length - a.href.length).find((o) => estActif(chemin, o.href))?.href;
  // Sur téléphone, la rangée d'onglets défile : l'onglet courant est ramené à l'écran, en ne faisant défiler
  // que la rangée (jamais la page, pour ne pas casser la position retrouvée après un retour arrière).
  const refActif = useRef<HTMLAnchorElement>(null);
  const refNav = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = refNav.current;
    const onglet = refActif.current;
    if (nav && onglet) nav.scrollLeft = onglet.offsetLeft - (nav.clientWidth - onglet.clientWidth) / 2;
  }, [actif]);
  return (
    <nav ref={refNav} aria-label="Rubriques de mon espace" className="relative -mx-5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-1.5">
        {onglets.map((o) => (
          <li key={o.href} className="shrink-0">
            <Link
              href={o.href}
              ref={o.href === actif ? refActif : undefined}
              aria-current={o.href === actif ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ${o.href === actif ? "bg-bloc text-sur-bloc" : "border-[1.5px] border-trait bg-surface text-encre-2 hover:text-encre"}`}
            >
              {o.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Lien de retour vers la page parente : toujours au même endroit, toujours le même libellé de forme.
export function Retour({ href, libelle }: { href: string; libelle: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-lien">
      <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-none stroke-current stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round]">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      {libelle}
    </Link>
  );
}

// Ferme un menu <details> quand on touche ailleurs ou qu'on appuie sur Échap.
export function FermetureMenu({ id }: { id: string }) {
  useEffect(() => {
    const menu = () => document.getElementById(id) as HTMLDetailsElement | null;
    const dehors = (e: PointerEvent) => {
      const m = menu();
      if (m?.open && !m.contains(e.target as Node)) m.open = false;
    };
    const echap = (e: KeyboardEvent) => {
      const m = menu();
      if (e.key === "Escape" && m?.open) {
        m.open = false;
        m.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [id]);
  return null;
}
