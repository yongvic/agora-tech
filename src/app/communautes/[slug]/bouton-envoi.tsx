"use client";

import { useFormStatus } from "react-dom";

export function BoutonEnvoi({ suit }: { suit: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-pressed={suit}
      className={`inline-flex min-h-12 items-center justify-center rounded-full px-5 font-bold disabled:opacity-60 ${suit ? "bouton-secondaire" : "bg-laterite text-white"}`}
    >
      {pending ? "…" : suit ? "✓ Tu suis cette communauté" : "Suivre cette communauté"}
    </button>
  );
}
