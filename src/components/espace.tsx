import type { ReactNode } from "react";
import { Suspense } from "react";
import { BoutonDeconnexion } from "@/components/deconnexion";
import { LiensPublics, NavigationMobile } from "@/components/entete-public";
import { FermetureMenu, NavLaterale, OngletsEspace, type GroupeEspace } from "@/components/navigation";
import { PaletteCommandes } from "@/components/palette";
import { commandesEspace } from "@/components/commandes";
import { aTraiterParCommunaute, communauteActive, communautesGerees } from "@/lib/communaute-active";
import { choisirCommunaute } from "@/app/communaute/choix-actions";
import { BoutonTheme } from "@/components/theme";
import { Carte, Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { LIBELLE_ROLE, type Role } from "@/lib/roles";

export { BoutonDeconnexion };

// Rubriques visibles dans l'espace d'une personne : seulement celles auxquelles elle a accès, groupées.
// Une même personne peut être participante, responsable et partenaire : tout est à un clic.
// Les compteurs disent ce qui attend une action, pour la communauté affichée.
export async function rubriquesEspace(userId: string, role: Role): Promise<GroupeEspace[]> {
  const [partenaire, active] = await Promise.all([
    db.partenaire.findUnique({ where: { userId }, select: { statut: true } }),
    communauteActive(userId),
  ]);
  const groupes: GroupeEspace[] = [
    {
      titre: "Moi",
      liens: [
        { href: "/mon-espace", libelle: "Mes événements", icone: "billet" },
        { href: "/mon-espace/passeport", libelle: "Mon passeport", icone: "qr" },
      ],
    },
  ];
  // Un admin ne voit « Ma communauté » que s'il gère lui-même une communauté.
  if (role === "responsable" || (role === "admin_ift" && active)) {
    const [membres, reponses, bilans] = active
      ? await Promise.all([
          db.membreCommunaute.count({ where: { communauteId: active.id, statut: "en_attente", communaute: { statut: "validee" } } }),
          db.demandeSalle.count({ where: { communauteId: active.id, statut: "contre_proposition" } }),
          db.evenement.count({ where: { communauteId: active.id, statut: "publie", bilan: null, fin: { lt: new Date(), gte: new Date(Date.now() - 30 * 86_400_000) } } }),
        ])
      : [0, 0, 0];
    groupes.push({
      titre: "Ma communauté",
      liens: [
        { href: "/communaute", libelle: "Tableau de bord", icone: "bord" },
        { href: "/communaute/evenements", libelle: "Événements", icone: "agenda", compteur: bilans },
        { href: "/communaute/demandes", libelle: "Salles et demandes", icone: "porte", compteur: reponses },
        { href: "/communaute/membres", libelle: "Membres", icone: "gens", compteur: membres },
        { href: "/communaute/vitrine", libelle: "Page publique", icone: "page" },
        { href: "/communaute/intervenants", libelle: "Intervenants", icone: "micro" },
      ],
    });
  }
  if (partenaire?.statut === "valide") groupes.push({ titre: "Partenaire", liens: [{ href: "/partenaire", libelle: "Espace partenaire", icone: "poignee" }] });
  if (role === "admin_ift") groupes.push({ titre: "Admin IFT", liens: [{ href: "/admin", libelle: "Espace admin", icone: "cle" }] });
  return groupes;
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

// Coquille des espaces participant, responsable et partenaire.
// Ordinateur (≥ 1024 px) : barre latérale fixe avec toutes les rubriques, contenu sur toute la largeur
// restante. Téléphone : onglets en haut, barre du bas. Repères constants : logo, recherche des pages
// (Ctrl + K), compte, titre de la page en h1.
export async function CoquilleEspace({
  user,
  role,
  titre,
  sousTitre,
  communaute = false,
  actions,
  children,
}: {
  user: { id: string; name: string };
  role: Role;
  titre: ReactNode;
  sousTitre?: ReactNode;
  // Pages de « Ma communauté » : affiche le sélecteur quand la personne gère plusieurs communautés.
  communaute?: boolean;
  // Bouton principal de la page, à droite du titre.
  actions?: ReactNode;
  children: ReactNode;
}) {
  const groupes = await rubriquesEspace(user.id, role);
  const commandes = await commandesEspace(user.id, groupes);
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="hidden border-r border-trait bg-surface px-3.5 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:gap-4">
        <div className="px-2.5">
          <Logo />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
          <NavLaterale groupes={groupes} />
        </div>
      </aside>
      <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-4 sm:px-8 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          <div className="lg:hidden">
            <Logo />
          </div>
          <PaletteCommandes commandes={commandes} />
          {/* Sur ordinateur, les rubriques publiques restent à un clic (sur téléphone : barre du bas). */}
          <nav aria-label="Navigation de l'en-tête" className="hidden items-center text-sm font-semibold sm:flex">
            <LiensPublics />
          </nav>
          <MenuCompte nom={user.name} role={role} />
        </header>
        <div className="mt-5 lg:hidden">
          <OngletsEspace groupes={groupes} />
        </div>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="titre text-3xl sm:text-4xl">{titre}</h1>
            {sousTitre && <p className="mt-1.5 text-sm text-encre-2">{sousTitre}</p>}
            {communaute && <SelecteurCommunaute userId={user.id} />}
          </div>
          {actions}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3">{children}</div>
      </div>
      <Suspense fallback={null}>
        <NavigationMobile />
      </Suspense>
    </div>
  );
}

// Choix de la communauté affichée (seulement si la personne en gère plusieurs).
async function SelecteurCommunaute({ userId }: { userId: string }) {
  const [communautes, active, aTraiter] = await Promise.all([communautesGerees(userId), communauteActive(userId), aTraiterParCommunaute(userId)]);
  if (communautes.length < 2 || !active) return null;
  // Ce qui attend dans les autres communautés : signalé sur le bouton, pour ne rien manquer.
  const ailleurs = communautes.reduce((n, c) => n + (c.id === active.id ? 0 : (aTraiter.get(c.id) ?? 0)), 0);
  return (
    <details id="choix-communaute" className="group relative mt-2 w-fit">
      <FermetureMenu id="choix-communaute" />
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span className="sr-only">Communauté affichée :</span>
        {active.nom}
        {ailleurs > 0 && (
          <span className="rounded-full bg-laterite px-2 py-0.5 font-mono text-xs font-bold text-white">
            {ailleurs}
            <span className="sr-only"> à traiter dans une autre communauté</span>
          </span>
        )}
        <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
      </summary>
      <form action={choisirCommunaute} className="absolute left-0 z-30 mt-2 grid w-72 gap-1 rounded-carte bg-surface p-2 shadow-haute">
        <p className="px-2 pt-1 pb-2 text-xs text-encre-2">Tu gères {communautes.length} communautés. Afficher :</p>
        {communautes.map((c) => (
          <button
            key={c.id}
            type="submit"
            name="communauteId"
            value={c.id}
            aria-current={c.id === active.id ? "true" : undefined}
            className={`flex min-h-11 items-center justify-between rounded-xl px-3 text-left text-sm font-semibold ${c.id === active.id ? "bg-laterite-doux text-lien" : "hover:bg-laterite-doux/60"}`}
          >
            {c.nom}
            <span className="flex items-center gap-2">
              {(aTraiter.get(c.id) ?? 0) > 0 && (
                <span className="rounded-full bg-laterite px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {aTraiter.get(c.id)}
                  <span className="sr-only"> à traiter</span>
                </span>
              )}
              {c.id === active.id && <span aria-hidden>✓</span>}
            </span>
          </button>
        ))}
      </form>
    </details>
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
