"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

export type Commande = { libelle: string; groupe: string; href: string; motsCles?: string };

const simplifier = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Palette de commandes (refonte du 18/12) : Ctrl + K (⌘ + K sur Mac), ou le bouton de l'en-tête, ouvre une
// recherche dans les rubriques et actions de la personne. Flèches pour choisir, Entrée pour y aller,
// Échap pour fermer. Sans résultat, la recherche part dans tout le site.
// Accessibilité : <dialog> modal (focus gardé dedans, Échap natif), champ en combobox, liste en listbox.
export function PaletteCommandes({ commandes, surBloc = false }: { commandes: Commande[]; surBloc?: boolean }) {
  // surBloc : dans la barre latérale foncée de l'espace admin (pleine largeur).
  const router = useRouter();
  const dialogue = useRef<HTMLDialogElement>(null);
  const champ = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [choix, setChoix] = useState(0);
  const id = useId();

  const resultats = useMemo(() => {
    const termes = simplifier(q).split(/\s+/).filter(Boolean);
    const trouves = termes.length
      ? commandes.filter((c) => {
          const texte = simplifier(`${c.libelle} ${c.groupe} ${c.motsCles ?? ""}`);
          return termes.every((t) => texte.includes(t));
        })
      : commandes;
    return q.trim() ? [...trouves, { libelle: `Chercher « ${q.trim()} » dans tout le site`, groupe: "Recherche", href: `/recherche?q=${encodeURIComponent(q.trim())}` }] : trouves;
  }, [q, commandes]);

  const ouvrir = () => {
    setQ("");
    setChoix(0);
    dialogue.current?.showModal();
    champ.current?.focus();
  };
  const aller = (c?: Commande) => {
    if (!c) return;
    dialogue.current?.close();
    router.push(c.href);
  };

  useEffect(() => {
    const raccourci = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (dialogue.current?.open) dialogue.current.close();
        else ouvrir();
      }
    };
    document.addEventListener("keydown", raccourci);
    return () => document.removeEventListener("keydown", raccourci);
  }, []);

  // L'option choisie reste visible quand on la déplace au clavier.
  useEffect(() => {
    document.getElementById(`${id}-${choix}`)?.scrollIntoView({ block: "nearest" });
  }, [choix, id]);

  return (
    <>
      <button
        type="button"
        onClick={ouvrir}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        className={`flex min-h-11 items-center gap-2 rounded-full border-[1.5px] text-sm font-semibold ${
          surBloc ? "border-sur-bloc/25 bg-sur-bloc/5 px-3 text-sur-bloc/80 hover:text-sur-bloc" : "border-trait bg-surface px-3 text-encre-2 hover:text-encre"
        } ${surBloc ? "w-full justify-start" : "ml-auto w-11 justify-center sm:w-auto sm:justify-start lg:ml-0 lg:min-w-64"}`}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className={surBloc ? "" : "sr-only sm:not-sr-only"}>Aller à…</span>
        <kbd aria-hidden className="ml-auto hidden rounded-md border border-current/30 px-1.5 font-sans text-xs lg:inline">Ctrl K</kbd>
      </button>
      <dialog
        ref={dialogue}
        aria-label="Aller à une page ou faire une action"
        className="m-auto mt-[12vh] w-[min(36rem,calc(100%-2rem))] overflow-hidden rounded-carte bg-surface p-0 text-encre shadow-haute backdrop:bg-black/50"
        onClick={(e) => {
          if (e.target === dialogue.current) dialogue.current.close();
        }}
      >
        <input
          ref={champ}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setChoix(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setChoix((c) => Math.min(c + 1, resultats.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setChoix((c) => Math.max(c - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              aller(resultats[choix]);
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-liste`}
          aria-activedescendant={resultats.length ? `${id}-${choix}` : undefined}
          aria-autocomplete="list"
          aria-label="Page ou action"
          placeholder="Tape « membres », « réserver », « check-in »…"
          autoComplete="off"
          className="w-full border-b border-trait bg-transparent px-4 py-4 text-base placeholder:text-encre-2"
        />
        <ul id={`${id}-liste`} role="listbox" aria-label="Résultats" className="max-h-[50vh] overflow-y-auto p-2">
          {resultats.map((c, i) => (
            <li
              key={c.href}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === choix}
              onMouseMove={() => setChoix(i)}
              onClick={() => aller(c)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm ${i === choix ? "bg-laterite-doux text-lien" : ""}`}
            >
              <span className="font-semibold">{c.libelle}</span>
              <span className="shrink-0 text-xs text-encre-2">{c.groupe}</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-trait px-4 py-2 text-xs text-encre-2">↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer</p>
      </dialog>
    </>
  );
}
