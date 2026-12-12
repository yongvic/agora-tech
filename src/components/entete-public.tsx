import Link from "next/link";
import { Suspense } from "react";
import { BarreBas, LienEntete } from "@/components/navigation";
import { BoutonTheme } from "@/components/theme";
import { Logo } from "@/components/ui";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { lireSession } from "@/lib/session";

// Destination « Mon espace » selon le rôle (ou la connexion), et les adresses qui comptent comme « dans mon espace ».
async function destinationEspace() {
  const session = await lireSession();
  const role = session?.user.role;
  if (!session) return { href: "/connexion", libelle: "Connexion", actifPour: ["/inscription", "/mot-de-passe-oublie"], connecte: false };
  return {
    href: estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/mon-espace",
    libelle: "Mon espace",
    actifPour: ["/mon-espace", "/communaute", "/partenaire", "/admin"],
    connecte: true,
  };
}

// Lien « Se connecter » ou « Mon espace » selon la session (lue à chaque requête, d'où le Suspense).
export async function LienCompte({ surBloc = true, pilule = false }: { surBloc?: boolean; pilule?: boolean }) {
  const d = await destinationEspace();
  const style = pilule
    ? "bouton-anime bg-laterite px-5 font-bold text-white shadow-[0_8px_20px_rgb(194_65_12/.25)]"
    : surBloc
      ? "bg-sur-bloc/10 hover:bg-sur-bloc/20"
      : "border-[1.5px] border-trait bg-surface";
  return (
    <Link href={d.href} className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-4 ${style}`}>
      {d.connecte ? "Mon espace" : "Se connecter"}
    </Link>
  );
}

// Barre du bas (téléphone) : présente sur toutes les pages publiques et dans les espaces.
export async function NavigationMobile() {
  const d = await destinationEspace();
  return <BarreBas espace={{ href: d.href, libelle: d.libelle, actifPour: d.actifPour }} />;
}

const LIENS_PUBLICS = [
  { href: "/agenda", libelle: "Agenda", actifPour: ["/evenements"], visible: "sm:inline-block" },
  { href: "/communautes", libelle: "Communautés", actifPour: [], visible: "sm:inline-block" },
  { href: "/opportunites", libelle: "Opportunités", actifPour: [], visible: "lg:inline-block" },
  { href: "/trophees", libelle: "Trophées", actifPour: [], visible: "lg:inline-block" },
];

// Liens de l'en-tête sur ordinateur (sur téléphone, la barre du bas les remplace). La page active dépend de
// l'adresse, lue à la requête : des liens simples s'affichent pendant ce temps (même place, même taille).
export function LiensPublics({ surBloc = false }: { surBloc?: boolean }) {
  const classe = surBloc ? "!text-sur-bloc/80 hover:!text-sur-bloc" : "";
  return (
    <Suspense
      fallback={LIENS_PUBLICS.map((l) => (
        <Link key={l.href} href={l.href} className={`hidden rounded-full px-4 py-2.5 ${l.visible} ${surBloc ? "text-sur-bloc/80" : "text-encre-2"}`}>
          {l.libelle}
        </Link>
      ))}
    >
      {LIENS_PUBLICS.map((l) => (
        <LienEntete key={l.href} href={l.href} actifPour={l.actifPour} className={`hidden ${l.visible} ${classe}`}>
          {l.libelle}
        </LienEntete>
      ))}
    </Suspense>
  );
}

// En-tête des pages publiques autres que l'accueil.
export function EntetePublic() {
  return (
    <>
      <header className="border-b border-trait bg-fond/90 px-5 backdrop-blur sm:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 py-3 sm:py-4">
          <Logo />
          <nav aria-label="Navigation de l'en-tête" className="flex items-center gap-1 text-sm font-semibold">
            <LiensPublics />
            <BoutonTheme className="text-encre-2 hover:text-encre" />
            <Link href="/recherche" aria-label="Rechercher" className="hidden h-11 w-11 place-items-center rounded-full text-encre-2 hover:text-encre sm:grid">
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </Link>
            <span className="hidden sm:inline">
              <Suspense fallback={<span className="inline-block h-11 w-28 rounded-full bg-surface" />}>
                <LienCompte surBloc={false} />
              </Suspense>
            </span>
          </nav>
        </div>
      </header>
      <Suspense fallback={null}>
        <NavigationMobile />
      </Suspense>
    </>
  );
}

// Pied de page commun : ce qui n'a pas sa place dans la barre du bas reste atteignable.
export function PiedDePage() {
  return (
    <footer className="mt-auto border-t border-trait px-5 py-6 sm:px-10">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-6 gap-y-3 text-sm text-encre-2">
        <span>Agora Tech · avec l&apos;Institut français du Togo</span>
        <nav aria-label="Liens du pied de page" className="flex flex-wrap gap-x-4 gap-y-1">
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/opportunites">Opportunités</Link>
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/trophees">Trophées</Link>
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/intervenants">Intervenants</Link>
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/lieux">Lieux</Link>
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/partenaire/devenir">Devenir partenaire</Link>
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/confidentialite">Confidentialité</Link>
          <Link className="inline-flex min-h-11 items-center hover:text-encre" href="/conditions">Conditions</Link>
          <a className="inline-flex min-h-11 items-center hover:text-encre" href="https://github.com/yongvic/agora-tech">Code source</a>
        </nav>
      </div>
    </footer>
  );
}
