"use client";

import { useFormStatus } from "react-dom";

export function BoutonEnvoi({ suit }: { suit: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={suit}
      className={`inline-flex min-h-12 items-center justify-center rounded-full border border-encre-2 px-5 font-bold text-lien disabled:opacity-60 ${suit ? "bg-ift-doux" : "bg-surface hover:bg-ift-doux"}`}
    >
      {pending ? "Enregistrement…" : suit ? "✓ Suivi par email" : "Suivre par email"}
    </button>
  );
}
