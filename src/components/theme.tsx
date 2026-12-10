"use client";

import { useEffect, useState } from "react";

type Theme = "auto" | "light" | "dark";
const LIBELLE: Record<Theme, string> = { auto: "Thème : automatique", light: "Thème : clair", dark: "Thème : sombre" };
const SUIVANT: Record<Theme, Theme> = { auto: "light", light: "dark", dark: "auto" };

// Bouton Auto → Clair → Sombre. Le choix reste sur l'appareil (localStorage) ; « Auto » suit le réglage du système.
export function BoutonTheme({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>("auto");
  useEffect(() => {
    const t = localStorage.getItem("theme");
    // Lecture après le montage : le serveur ne connaît pas le choix fait sur l'appareil.
    setTimeout(() => setTheme(t === "light" || t === "dark" ? t : "auto"), 0);
  }, []);
  function changer() {
    const t = SUIVANT[theme];
    setTheme(t);
    if (t === "auto") {
      localStorage.removeItem("theme");
      delete document.documentElement.dataset.theme;
    } else {
      localStorage.setItem("theme", t);
      document.documentElement.dataset.theme = t;
    }
  }
  return (
    <button type="button" onClick={changer} aria-label={`${LIBELLE[theme]} (changer)`} title={LIBELLE[theme]} className={`grid h-10 w-10 place-items-center rounded-full ${className}`}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
        {theme === "dark" ? (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        ) : theme === "light" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" />
          </>
        )}
      </svg>
    </button>
  );
}
