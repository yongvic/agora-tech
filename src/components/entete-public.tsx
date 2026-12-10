import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/ui";
import { ACCUEIL_PAR_ROLE, estRole } from "@/lib/roles";
import { lireSession } from "@/lib/session";
import { BoutonTheme } from "@/components/theme";

// Lien « Se connecter » ou « Mon espace » selon la session (lue à chaque requête, d'où le Suspense).
export async function LienCompte({ surBloc = true }: { surBloc?: boolean }) {
  const session = await lireSession();
  const role = session?.user.role;
  const href = session ? (estRole(role) ? ACCUEIL_PAR_ROLE[role] : "/mon-espace") : "/connexion";
  return (
    <Link
      href={href}
      className={`rounded-full px-4 py-2.5 ${surBloc ? "bg-sur-bloc/10 hover:bg-sur-bloc/20" : "border-[1.5px] border-trait bg-surface"}`}
    >
      {session ? "Mon espace" : "Se connecter"}
    </Link>
  );
}

// En-tête des pages publiques autres que l'accueil.
export function EntetePublic() {
  return (
    <header className="border-b border-trait bg-fond/90 px-5 backdrop-blur sm:px-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between py-4">
        <Logo />
        <nav aria-label="Navigation principale" className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/agenda" className="hidden rounded-full px-4 py-2.5 text-encre-2 hover:text-encre sm:inline-block">
            Agenda
          </Link>
          <Link href="/communautes" className="hidden rounded-full px-4 py-2.5 text-encre-2 hover:text-encre sm:inline-block">
            Communautés
          </Link>
          <Link href="/opportunites" className="hidden rounded-full px-4 py-2.5 text-encre-2 hover:text-encre lg:inline-block">
            Opportunités
          </Link>
          <Link href="/trophees" className="hidden rounded-full px-4 py-2.5 text-encre-2 hover:text-encre lg:inline-block">
            Trophées
          </Link>
          <BoutonTheme className="text-encre-2 hover:text-encre" />
          <Link href="/recherche" aria-label="Rechercher" className="grid h-10 w-10 place-items-center rounded-full text-encre-2 hover:text-encre">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </Link>
          <Suspense fallback={<span className="inline-block h-10 w-28 rounded-full bg-surface" />}>
            <LienCompte surBloc={false} />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
