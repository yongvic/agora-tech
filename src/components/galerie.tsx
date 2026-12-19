"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PhotoTerrain } from "@/lib/terrain";

// Place de chaque photo dans la mosaïque (téléphone : 2 colonnes ; grand écran : 4 colonnes).
const PLACES = [
  "col-span-2 row-span-2",
  "row-span-2",
  "",
  "",
  "",
  "",
  "col-span-2",
];

function Chevron({ sens }: { sens: "gauche" | "droite" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
      <path d={sens === "gauche" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

// Galerie des événements : mosaïque sobre et visionneuse plein écran (Échap pour fermer, flèches pour naviguer).
export function GalerieEvenements({ photos }: { photos: PhotoTerrain[] }) {
  const [ouverte, ouvrir] = useState<number | null>(null);
  const dialogue = useRef<HTMLDialogElement>(null);
  const declencheur = useRef<HTMLButtonElement | null>(null);

  const fermer = useCallback(() => dialogue.current?.close(), []);
  const aller = useCallback((pas: number) => ouvrir((i) => (i === null ? i : (i + pas + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    const d = dialogue.current;
    if (ouverte !== null && d && !d.open) d.showModal();
  }, [ouverte]);

  useEffect(() => {
    if (ouverte === null) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") aller(1);
      if (e.key === "ArrowLeft") aller(-1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [ouverte, aller]);

  const photo = ouverte === null ? null : photos[ouverte];

  return (
    <>
      <ul className="grid auto-rows-[9.5rem] grid-flow-dense grid-cols-2 gap-2.5 sm:auto-rows-[11rem] sm:gap-3 lg:grid-cols-4 lg:auto-rows-[12.5rem]">
        {photos.map((p, i) => (
          <li key={p.id} className={PLACES[i] ?? ""}>
            <button
              type="button"
              onClick={(e) => { declencheur.current = e.currentTarget; ouvrir(i); }}
              aria-label={p.evenement + " : " + p.legende + " (agrandir la photo)"}
              className={"group relative block size-full overflow-hidden rounded-[18px] text-left " + (p.visuel ? "bg-[#161519]" : "bg-bloc")}
            >
              <Image
                src={p.src}
                alt={p.alt}
                fill
                sizes={i === 0 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"}
                className={(p.visuel ? "object-contain" : "object-cover") + " motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-[1.04]"}
              />
              <span aria-hidden className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 pt-10 text-white">
                <span className="block text-xs font-bold tracking-[0.08em] uppercase text-soleil">{p.evenement}</span>{" "}
                <span className="mt-0.5 line-clamp-2 block text-sm leading-snug font-semibold">{p.legende}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogue}
        aria-label={photo ? photo.legende : "Visionneuse"}
        onClose={() => { ouvrir(null); declencheur.current?.focus(); }}
        onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-white backdrop:bg-[#0b1d27]/92 backdrop:backdrop-blur-sm"
      >
        {photo && (
          <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto] gap-3 p-3 sm:p-6" onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}>
            <div className="flex items-center justify-between gap-3">
              <p className="font-mono text-xs font-semibold tracking-[0.08em] text-white/80">{(ouverte ?? 0) + 1} / {photos.length}</p>
              <button type="button" onClick={fermer} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-bold hover:bg-white/20" autoFocus>
                Fermer <span aria-hidden>✕</span>
              </button>
            </div>
            <figure className="relative mx-auto grid size-full max-w-6xl grid-rows-[minmax(0,1fr)_auto] gap-3">
              <div className="relative min-h-0">
                <Image key={photo.id} src={photo.src} alt={photo.alt} fill sizes="100vw" className="object-contain" />
              </div>
              <figcaption className="mx-auto w-full max-w-3xl text-center">
                <p className="font-titre text-xl leading-tight font-extrabold uppercase sm:text-2xl">{photo.legende}</p>
                <p className="mt-1 text-sm text-white/80">
                  <span className="font-bold text-soleil">{photo.evenement}</span> · {photo.date}
                </p>
                <p className="mt-1 text-xs text-white/70">
                  Photo : {photo.credit}{photo.licence ? " · " + photo.licence : ""} ·{" "}
                  <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">source ↗</a>
                </p>
              </figcaption>
            </figure>
            <div className="flex items-center justify-center gap-3">
              <button type="button" onClick={() => aller(-1)} aria-label="Photo précédente" className="grid size-12 place-items-center rounded-full bg-white/10 hover:bg-white/20"><Chevron sens="gauche" /></button>
              <button type="button" onClick={() => aller(1)} aria-label="Photo suivante" className="grid size-12 place-items-center rounded-full bg-white text-bloc hover:bg-soleil"><Chevron sens="droite" /></button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
