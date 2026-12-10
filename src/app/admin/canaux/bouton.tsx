"use client";

import { useFormStatus } from "react-dom";

export function BoutonAction({ libelle, enCours, secondaire = false }: { libelle: string; enCours: string; secondaire?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`min-h-11 rounded-full px-5 text-sm font-bold disabled:opacity-60 ${secondaire ? "border-[1.5px] border-trait" : "bg-bloc text-sur-bloc"}`}
    >
      {pending ? enCours : libelle}
    </button>
  );
}
