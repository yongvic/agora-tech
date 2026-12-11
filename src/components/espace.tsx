import type { ReactNode } from "react";
import { Suspense } from "react";
import { BoutonDeconnexion } from "@/components/deconnexion";
import { LiensPublics, NavigationMobile } from "@/components/entete-public";
import { FermetureMenu, OngletsEspace } from "@/components/navigation";
import { BoutonTheme } from "@/components/theme";
import { Carte, Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { LIBELLE_ROLE, type Role } from "@/lib/roles";

export { BoutonDeconnexion };

// Rubriques visibles dans l'espace d'une personne : seulement celles auxquelles elle a accès.
// Une même personne peut être participante, responsable et partenaire : tout est à un onglet.
export async function ongletsEspace(userId: string, role: Role) {
  const [partenaire, communautes] = await Promise.all([
    db.partenaire.findUnique({ where: { userId }, select: { statut: true } }),
    db.responsableCommunaute.count({ where: { userId } }),
  ]);
  const onglets = [
    { href: "/mon-espace", libelle: "Mes événements" },
    { href: "/mon-espace/passeport", libelle: "Mon passeport" },
  ];
  // Un admin ne voit « Ma communauté » que s'il gère lui-même une communauté.
  if (role === "responsable" || (role === "admin_ift" && communautes > 0)) onglets.push({ href: "/communaute", libelle: "Ma communauté" });
  if (partenaire?.statut === "valide") onglets.push({ href: "/partenaire", libelle: "Partenaire" });
  if (role === "admin_ift") onglets.push({ href: "/admin", libelle: "Admin IFT" });
  return onglets;
}

// Menu du compte : nom, rôle, thème et déconnexion, rangés derrière un appui volontaire
// (la déconnexion n'est plus le bouton le plus visible de l'écran, là où le pouce cherche le menu).
// Se ferme en touchant ailleurs ou avec Échap (FermetureMenu).
export function MenuCompte({ nom, role }: { nom: string; role: Role }) {
  const initiales = nom
    .trim()
    .split(/\s+/)
    .map((m) => m[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <details id="menu-compte" className="group relative">
      <FermetureMenu id="menu-compte" />
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border-[1.5px] border-trait bg-surface py-1 pr-3 pl-1 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-laterite font-titre text-base font-extrabold text-white">
          {initiales}
        </span>
        Compte
        <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="absolute right-0 z-30 mt-2 grid w-64 gap-1 rounded-carte bg-surface p-3 shadow-haute">
        <p className="px-1 pb-2">
          <b className="block">{nom}</b>
          <span className="text-sm text-encre-2">{LIBELLE_ROLE[role]}</span>
        </p>
        <div className="flex items-center justify-between rounded-xl px-1">
          <span className="text-sm">Thème</span>
          <BoutonTheme className="text-encre-2 hover:text-encre" />
        </div>
        <BoutonDeconnexion className="w-full border-[1.5px] border-trait text-left" />
      </div>
    </details>
  );
}

// Coquille des espaces participant, responsable et partenaire (téléphone d'abord).
// Repères constants : logo (retour à l'accueil public), onglets de l'espace avec la rubrique courante,
// titre de la page en h1, barre du bas sur téléphone.
export async function CoquilleEspace({
  user,
  role,
  titre,
  sousTitre,
  children,
}: {
  user: { id: string; name: string };
  role: Role;
  titre: ReactNode;
  sousTitre?: ReactNode;
  children: ReactNode;
}) {
  const onglets = await ongletsEspace(user.id, role);
  return (
    <>
      <div className="mx-auto w-full max-w-4xl flex-1 px-5 py-4 sm:px-8 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          <Logo />
          {/* Sur ordinateur, les rubriques publiques restent à un clic (sur téléphone : barre du bas). */}
          <nav aria-label="Navigation de l'en-tête" className="ml-auto hidden items-center text-sm font-semibold sm:flex">
            <LiensPublics />
          </nav>
          <MenuCompte nom={user.name} role={role} />
        </header>
        <div className="mt-5">
          <OngletsEspace onglets={onglets} />
        </div>
        <h1 className="titre mt-6 text-3xl sm:text-4xl">{titre}</h1>
        {sousTitre && <p className="mt-1.5 text-sm text-encre-2">{sousTitre}</p>}
        <div className="mt-4 grid grid-cols-1 gap-3">{children}</div>
      </div>
      <Suspense fallback={null}>
        <NavigationMobile />
      </Suspense>
    </>
  );
}

// État vide utile : dit pourquoi c'est vide et quoi faire.
export function EtatVide({ etiquette, children }: { etiquette: string; children: ReactNode }) {
  return (
    <Carte className="p-5">
      <p className="font-semibold">{etiquette}</p>
      <p className="mt-1 text-sm text-encre-2">{children}</p>
    </Carte>
  );
}
