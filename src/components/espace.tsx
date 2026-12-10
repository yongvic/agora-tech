import type { ReactNode } from "react";
import { deconnecter } from "@/app/(auth)/actions";
import { Carte, Logo } from "@/components/ui";
import { LIBELLE_ROLE, type Role } from "@/lib/roles";
import { BoutonTheme } from "@/components/theme";

export function BoutonDeconnexion({ className = "" }: { className?: string }) {
  return (
    <form action={deconnecter}>
      <button type="submit" className={`min-h-11 rounded-full px-4 text-sm font-bold ${className}`}>
        Se déconnecter
      </button>
    </form>
  );
}

// Coquille des espaces participant, responsable et partenaire (mobile d'abord).
export function CoquilleEspace({
  nom,
  role,
  titre,
  children,
}: {
  nom: string;
  role: Role;
  titre: ReactNode;
  children: ReactNode;
}) {
  const mots = nom.trim().split(/\s+/);
  const prenom = mots[0];
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between">
        <Logo />
        <span className="flex items-center gap-1">
          <BoutonTheme className="text-encre-2 hover:text-encre" />
          <BoutonDeconnexion className="border-[1.5px] border-trait bg-surface" />
        </span>
      </header>
      <div className="mt-8 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-encre-2">Bonjour,</p>
          <h1 className="titre text-3xl">
            {prenom} <em>{mots.slice(1).join(" ")}</em>
          </h1>
          <p className="etiquette mt-1">{LIBELLE_ROLE[role]}</p>
        </div>
        <span
          aria-hidden
          className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-laterite-vif to-laterite font-titre text-2xl font-extrabold text-white"
        >
          {mots
            .map((m) => m[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </span>
      </div>
      <h2 className="titre mt-8 text-xl">{titre}</h2>
      <div className="mt-3 grid gap-3">{children}</div>
    </div>
  );
}

export function EtatVide({ etiquette, children }: { etiquette: string; children: ReactNode }) {
  return (
    <Carte className="p-5">
      <p className="etiquette">{etiquette}</p>
      <p className="mt-2 text-sm text-encre-2">{children}</p>
    </Carte>
  );
}
