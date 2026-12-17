import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LOGO, COULEUR_MARQUE, SYMBOLE } from "@/lib/marque";

// Logo d'Agora Tech (src/lib/marque.ts) : symbole rouge IFT, lettres de la couleur du texte (encre sur fond
// clair, blanc sur fond sombre). Hauteur réglée par la classe ; lisible dès 28 px de haut (h-7).
export function LogoAgora({ className = "h-9" }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${LOGO.largeur} ${LOGO.hauteur}`} aria-hidden className={`w-auto shrink-0 ${className}`}>
      <path d={LOGO.symbole} fill={COULEUR_MARQUE} />
      {LOGO.gora.map((d) => (
        <path key={d.slice(0, 16)} d={d} fill="currentColor" />
      ))}
      {LOGO.tech.map((d) => (
        <path key={d.slice(0, 16)} d={d} fill="currentColor" stroke="currentColor" strokeWidth={LOGO.traitTech} strokeLinejoin="round" />
      ))}
    </svg>
  );
}

// Symbole seul (A et T entrelacés), pour les petites places.
export function SymboleAgora({ className = "h-6" }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${SYMBOLE.largeur} ${SYMBOLE.hauteur}`} aria-hidden className={`w-auto shrink-0 ${className}`}>
      <path d={SYMBOLE.d} fill={COULEUR_MARQUE} />
    </svg>
  );
}

// Logo de l'en-tête, avec la signature IFT.
export function Logo({ surBloc = false }: { surBloc?: boolean }) {
  return (
    <Link href="/" className="inline-flex flex-col items-start gap-1 leading-none" aria-label="Agora Tech, accueil, avec l'Institut français du Togo">
      <LogoAgora className="h-9 sm:h-11" />
      <span className={`flex items-center gap-1.5 text-xs ${surBloc ? "text-sur-bloc/70" : "text-encre-2"}`}>
        <span aria-hidden className="h-2.5 w-3.5 rounded-[2px] border-[1.5px] border-ift" />
        avec l&apos;Institut français du Togo
      </span>
    </Link>
  );
}

function Fleche() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

// Bouton principal : retour visuel au survol et à l'appui (classe bouton-anime, voir globals.css).
const pilule = "bouton-anime inline-flex min-h-12 items-center justify-between gap-3 rounded-full pl-5 pr-1.5 font-bold disabled:opacity-60";

// Bouton principal arrondi avec flèche dans un rond (style validé en série 9).
export function BoutonPilule({ children, className = "", ...props }: ComponentProps<"button">) {
  return (
    <button {...props} className={`${pilule} bg-laterite text-white shadow-action ${className}`}>
      {children}
      <span className="fleche grid h-9 w-9 place-items-center rounded-full bg-white text-action">
        <Fleche />
      </span>
    </button>
  );
}

export function LienPilule({
  href,
  children,
  variante = "principal",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variante?: "principal" | "clair" | "contour";
  className?: string;
}) {
  const couleurs =
    variante === "contour"
      ? "border-[1.5px] border-ift bg-surface text-lien"
      : variante === "principal"
        ? "bg-laterite text-white shadow-action"
        : "bg-sur-bloc text-[#161519]";
  const rond = variante === "principal" ? "bg-white text-action" : "bg-laterite text-white";
  return (
    <Link href={href} className={`${pilule} ${couleurs} ${className}`}>
      {children}
      <span className={`fleche grid h-9 w-9 place-items-center rounded-full ${rond}`}>
        <Fleche />
      </span>
    </Link>
  );
}

export function Carte({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-carte bg-surface shadow-carte ${className}`}>{children}</div>;
}

// Champ de formulaire : libellé toujours visible, erreur juste sous le champ.
export function Champ({
  label,
  erreur,
  aide,
  ...props
}: ComponentProps<"input"> & { label: string; erreur?: string; aide?: string }) {
  const id = props.id ?? props.name;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="libelle">
        {label}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined}
        className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3.5 text-[15px] outline-none focus:border-ift aria-invalid:border-danger"
      />
      {aide && !erreur && (
        <p id={`${id}-aide`} className="text-xs text-encre-2">
          {aide}
        </p>
      )}
      {erreur && (
        <p id={`${id}-erreur`} className="text-xs font-semibold text-danger">
          {erreur}
        </p>
      )}
    </div>
  );
}

export function MessageErreur({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-danger-doux px-3.5 py-2.5 text-sm font-semibold">
      {children}
    </p>
  );
}

export function ZoneTexte({
  label,
  erreur,
  aide,
  ...props
}: ComponentProps<"textarea"> & { label: string; erreur?: string; aide?: string }) {
  const id = props.id ?? props.name;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="libelle">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        {...props}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined}
        className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-3 text-[15px] outline-none focus:border-ift aria-invalid:border-danger"
      />
      {aide && !erreur && (
        <p id={`${id}-aide`} className="text-xs text-encre-2">
          {aide}
        </p>
      )}
      {erreur && (
        <p id={`${id}-erreur`} className="text-xs font-semibold text-danger">
          {erreur}
        </p>
      )}
    </div>
  );
}

// Choix multiple de thèmes, en pastilles cochables.
export function ChoixThemes({
  themes,
  coches = [],
  erreur,
}: {
  themes: readonly string[];
  coches?: string[];
  erreur?: string;
}) {
  return (
    <fieldset className="grid gap-2" aria-describedby={erreur ? "themes-erreur" : undefined}>
      <legend className="libelle mb-1.5">Thèmes (1 à 5)</legend>
      <div className="flex flex-wrap gap-2">
        {themes.map((t) => (
          <label key={t} className="cursor-pointer">
            <input type="checkbox" name="themes" value={t} defaultChecked={coches.includes(t)} className="peer sr-only" />
            <span className="inline-flex min-h-10 items-center rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-semibold peer-checked:border-laterite peer-checked:bg-laterite peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-ift">
              {t}
            </span>
          </label>
        ))}
      </div>
      {erreur && (
        <p id="themes-erreur" className="text-xs font-semibold text-danger">
          {erreur}
        </p>
      )}
    </fieldset>
  );
}

export function MessageSucces({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="rounded-carte bg-surface p-5 shadow-carte">
      {children}
    </div>
  );
}

// Monogramme d'une communauté (en attendant les logos, qui arrivent avec le stockage de fichiers).
// Logo de la communauté s'il existe, sinon ses initiales.
export function Monogramme({ texte, taille = "md", logo }: { texte: string; taille?: "md" | "lg"; logo?: string | null }) {
  const classes = taille === "lg" ? "h-24 w-24 rounded-[26px] text-4xl" : "h-12 w-12 rounded-[14px] text-lg";
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element -- logo déjà réduit à 512 px à l'envoi
    return <img src={logo} alt="" width={taille === "lg" ? 96 : 48} height={taille === "lg" ? 96 : 48} className={`shrink-0 bg-white object-contain ring-1 ring-trait ${classes}`} />;
  }
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center bg-bloc ring-1 ring-white/10 font-titre font-extrabold text-white ${classes}`}>
      {texte}
    </span>
  );
}
