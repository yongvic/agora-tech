"use client";

import { deconnecter } from "@/app/(auth)/actions";
import { viderPagesHorsLigne } from "@/components/service-worker";
import { effacerBrouillons } from "@/components/brouillon";

// Déconnexion : vide d'abord les pages gardées hors ligne (passeport, check-in) et les brouillons sur ce téléphone.
export function BoutonDeconnexion({ className = "" }: { className?: string }) {
  return (
    <form action={async () => {
      effacerBrouillons();
      await viderPagesHorsLigne();
      await deconnecter();
    }}>
      <button type="submit" className={`min-h-11 rounded-full px-4 text-sm font-bold ${className}`}>
        Se déconnecter
      </button>
    </form>
  );
}
