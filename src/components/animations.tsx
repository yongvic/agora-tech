"use client";

import { useEffect, useRef, useState } from "react";

// Apparition au défilement : les éléments marqués data-revele entrent en fondu, une seule fois.
// Sans JavaScript ou avec « réduire les animations », tout est visible d'emblée (voir globals.css).
export function Reveler() {
  useEffect(() => {
    const vus = new WeakSet<Element>();
    const sansObservateur = !("IntersectionObserver" in window);
    const observateur = sansObservateur
      ? null
      : new IntersectionObserver(
          (entrees) => {
            for (const entree of entrees) {
              if (entree.isIntersecting) {
                entree.target.classList.add("visible");
                observateur?.unobserve(entree.target);
              }
            }
          },
          { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
        );
    // Les sections qui arrivent plus tard (rendu en flux) sont prises en compte aussi.
    const brancher = () => {
      document.querySelectorAll("[data-revele]:not(.visible)").forEach((e) => {
        if (vus.has(e)) return;
        vus.add(e);
        if (observateur) observateur.observe(e);
        else e.classList.add("visible");
      });
    };
    brancher();
    const mutations = new MutationObserver(brancher);
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      mutations.disconnect();
      observateur?.disconnect();
    };
  }, []);
  return null;
}

// Chiffre qui monte jusqu'à sa valeur quand il entre à l'écran (une fois, environ 1,2 s).
export function CompteurAnime({ valeur, suffixe = "" }: { valeur: number; suffixe?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [affiche, setAffiche] = useState(valeur);
  useEffect(() => {
    const el = ref.current;
    if (!el || valeur === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    let image = 0;
    const observateur = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      observateur.disconnect();
      const debut = performance.now();
      const pas = (t: number) => {
        const p = Math.min(1, (t - debut) / 1200);
        setAffiche(Math.round(valeur * (1 - (1 - p) ** 3)));
        if (p < 1) image = requestAnimationFrame(pas);
      };
      setAffiche(0);
      image = requestAnimationFrame(pas);
    });
    observateur.observe(el);
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(image);
    };
  }, [valeur]);
  return (
    <span ref={ref}>
      {/* La valeur réelle est toujours lue par les lecteurs d'écran, pas les étapes du comptage. */}
      <span aria-hidden>
        {affiche.toLocaleString("fr-FR")}
        {suffixe}
      </span>
      <span className="sr-only">
        {valeur.toLocaleString("fr-FR")}
        {suffixe}
      </span>
    </span>
  );
}
