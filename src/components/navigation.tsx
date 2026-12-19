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

// ─── Navigation des espaces connectés (refonte du 18/12) ─────────────────────
// Ordinateur (≥ 1024 px) : barre latérale avec toutes les rubriques, groupées, et leurs compteurs.
// Téléphone et tablette : une rangée d'onglets (rubriques principales), plus une rangée de sous-onglets
// dans « Ma communauté ». Dans tous les cas, la rubrique courante est la plus précise qui correspond.
export type LienEspace = { href: string; libelle: string; compteur?: number; icone?: keyof typeof IconeRubrique };
export type GroupeEspace = { titre: string; liens: LienEspace[] };

const traitFin = "h-5 w-5 shrink-0 fill-none stroke-current stroke-[2] [stroke-linecap:round] [stroke-linejoin:round]";
export const IconeRubrique = {
  billet: <path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z" />,
  bord: <path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 4h6v4h-6zM4 20h6v-3H4z" />,
  agenda: <path d="M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4" />,
  porte: <path d="M5 20V5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v15M3 20h18M15 12h.01" />,
  gens: <path d="M9 12.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM17 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M15 15.2c2.6-.4 4.7.9 5.5 3.8" />,
  page: <path d="M6 3.5h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM8 8h8M8 12h8M8 16h5" />,
  micro: <path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />,
  poignee: <path d="M7 11l3-3 4 1 3-3 4 4-6 6-3-1-3 3-4-4zM3 14l4 4" />,
  cle: <path d="M8.5 15.5a4 4 0 1 1 3-6.6L21 9v3h-2v2h-3l-1.5-2.4" />,
};

function useLienActif(liens: LienEspace[]) {
  const chemin = usePathname();
  return [...liens].sort((a, b) => b.href.length - a.href.length).find((o) => estActif(chemin, o.href))?.href;
}

// Pastille du nombre d'éléments à traiter (annoncé en mots aux lecteurs d'écran).
function Pastille({ n, inverse = false }: { n?: number; inverse?: boolean }) {
  if (!n) return null;
  return (
    <span className={`ml-auto rounded-full px-2 py-0.5 font-mono text-xs font-bold ${inverse ? "bg-sur-bloc text-bloc" : "bg-laterite text-white"}`}>
      {n}
      <span className="sr-only"> à traiter</span>
    </span>
  );
}

export function NavLaterale({ groupes }: { groupes: GroupeEspace[] }) {
  const actif = useLienActif(groupes.flatMap((g) => g.liens));
  return (
    <nav aria-label="Rubriques de mon espace" className="flex flex-col gap-0.5">
      {groupes.map((g) => (
        <div key={g.titre} className="flex flex-col gap-0.5">
          <p className="etiquette px-2.5 pt-3.5 pb-1">{g.titre}</p>
          {g.liens.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={l.href === actif ? "page" : undefined}
              className={`flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 text-sm font-semibold ${l.href === actif ? "bg-laterite-doux text-lien shadow-[inset_3px_0_0_var(--color-laterite)]" : "text-encre-2 hover:bg-laterite-doux/60 hover:text-encre"}`}
            >
              {l.icone && (
                <svg viewBox="0 0 24 24" aria-hidden className={traitFin}>
                  {IconeRubrique[l.icone]}
                </svg>
              )}
              {l.libelle}
              <Pastille n={l.compteur} />
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

// Onglets (téléphone et tablette) : une rangée qui défile, l'onglet courant ramené à l'écran en ne faisant
// défiler que la rangée (jamais la page, pour ne pas casser la position retrouvée après un retour arrière).
function RangeeOnglets({ onglets, actif, label, petit = false }: { onglets: LienEspace[]; actif?: string; label: string; petit?: boolean }) {
  const refActif = useRef<HTMLAnchorElement>(null);
  const refNav = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = refNav.current;
    const onglet = refActif.current;
    if (nav && onglet) nav.scrollLeft = onglet.offsetLeft - (nav.clientWidth - onglet.clientWidth) / 2;
  }, [actif]);
  return (
    <nav ref={refNav} aria-label={label} className="relative -mx-5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex gap-1.5">
        {onglets.map((o) => (
          <li key={o.href} className="shrink-0">
            <Link
              href={o.href}
              ref={o.href === actif ? refActif : undefined}
              aria-current={o.href === actif ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-bold ${
                o.href === actif
                  ? petit
                    ? "bg-encre text-fond"
                    : "bg-bloc text-sur-bloc"
                  : "border-[1.5px] border-trait bg-surface text-encre-2 hover:text-encre"
              }`}
            >
              {o.libelle}
              <Pastille n={o.compteur} inverse={o.href === actif && !petit} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Téléphone et tablette : rubriques principales (la première de chaque groupe, sauf « Moi » en entier),
// puis les sous-rubriques du groupe courant quand il en a plusieurs.
export function OngletsEspace({ groupes }: { groupes: GroupeEspace[] }) {
  const tous = groupes.flatMap((g) => g.liens);
  const actif = useLienActif(tous);
  const principaux = groupes.flatMap((g, i) =>
    i === 0 ? g.liens : [{ ...g.liens[0], libelle: g.titre, compteur: g.liens.reduce((n, l) => n + (l.compteur ?? 0), 0) }],
  );
  const groupeCourant = groupes.find((g, i) => i > 0 && g.liens.some((l) => l.href === actif));
  const actifPrincipal = groupeCourant ? groupeCourant.liens[0].href : actif;
  return (
    <div className="grid gap-2">
      <RangeeOnglets onglets={principaux} actif={actifPrincipal} label="Rubriques de mon espace" />
      {groupeCourant && groupeCourant.liens.length > 1 && <RangeeOnglets onglets={groupeCourant.liens} actif={actif} label={groupeCourant.titre} petit />}
    </div>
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

// Ferme un menu <details> quand on touche ailleurs, qu'on appuie sur Échap, ou qu'un de ses choix est envoyé.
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
    const envoi = (e: SubmitEvent) => {
      const m = menu();
      if (m?.open && m.contains(e.target as Node)) m.open = false;
    };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", echap);
    document.addEventListener("submit", envoi);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", echap);
      document.removeEventListener("submit", envoi);
    };
  }, [id]);
  return null;
}
