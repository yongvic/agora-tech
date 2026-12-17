"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

// Bouton d'envoi d'un formulaire serveur : désactivé pendant l'action (pas de double envoi),
// avec un libellé d'attente. À placer à l'intérieur du <form>.
export function BoutonAttente({
  children,
  enCours = "Un instant…",
  className = "",
  ...reste
}: { children: ReactNode; enCours?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children">) {
  const { pending } = useFormStatus();
  return (
    <button {...reste} type="submit" disabled={pending || reste.disabled} aria-busy={pending || undefined} className={`disabled:opacity-60 ${className}`}>
      {pending ? enCours : children}
    </button>
  );
}
