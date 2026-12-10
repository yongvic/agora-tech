"use client";

import { useFormStatus } from "react-dom";

export function BoutonSynchro() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="min-h-11 rounded-full bg-bloc px-5 font-bold text-sur-bloc disabled:opacity-60">
      {pending ? "Synchronisation…" : "Synchroniser maintenant"}
    </button>
  );
}
