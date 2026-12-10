import Link from "next/link";
import { Suspense } from "react";
import { BoutonDeconnexion } from "@/components/espace";
import { BoutonTheme } from "@/components/theme";
import { LienActif } from "@/components/lien-actif";
import { exigerRole } from "@/lib/session";

const NAV: { libelle: string; href?: string; section?: string }[] = [
  { libelle: "À faire", href: "/admin" },
  { libelle: "Demandes de salle", href: "/admin/demandes" },
  { libelle: "Salles", href: "/admin/salles" },
  { libelle: "Écosystème", section: "Écosystème" },
  { libelle: "Communautés", href: "/admin/communautes" },
  { libelle: "Partenaires", href: "/admin/partenaires" },
  { libelle: "Conventions", href: "/admin/conventions" },
  { libelle: "Impact", href: "/admin/impact" },
  { libelle: "Notion", href: "/admin/notion" },
  { libelle: "Animation", section: "Animation" },
  { libelle: "Trophées", href: "/admin/trophees" },
  { libelle: "Opportunités", href: "/admin/opportunites" },
  { libelle: "Lettre d'info", href: "/admin/lettre" },
  { libelle: "Canaux", href: "/admin/canaux" },
  { libelle: "Modération", href: "/admin/moderation" },
];

function LiensAdmin() {
  return (
    <nav aria-label="Navigation admin" className="flex flex-col gap-1">
      {NAV.map((item) =>
        item.section ? (
          <p key={item.libelle} className="etiquette !text-sur-bloc/50 px-2.5 pt-3.5 pb-1">
            {item.section}
          </p>
        ) : item.href ? (
          // Le lien actif dépend de l'adresse (lue à la requête) : le lien simple s'affiche en attendant.
          <Suspense
            key={item.libelle}
            fallback={
              <Link href={item.href} className="flex min-h-10 items-center rounded-xl px-2.5 text-sm font-semibold text-sur-bloc/70">
                {item.libelle}
              </Link>
            }
          >
            <LienActif href={item.href} exact={item.href === "/admin"}>
              {item.libelle}
            </LienActif>
          </Suspense>
        ) : (
          <span key={item.libelle} className="flex min-h-10 items-center justify-between rounded-xl px-2.5 text-sm font-semibold text-sur-bloc/45">
            {item.libelle}
            <span className="etiquette !text-[9px] !text-sur-bloc/40">bientôt</span>
          </span>
        ),
      )}
    </nav>
  );
}

async function CarteAdmin() {
  const { user } = await exigerRole("admin_ift");
  return <span className="truncate text-sm font-semibold">{user.name}</span>;
}

// Coquille de l'espace admin (A-01) : barre latérale encre, validée en série 10.
// La barre est statique ; le contrôle d'accès se fait dans chaque page et dans la carte du compte.
export default function MiseEnPageAdmin({ children }: LayoutProps<"/admin">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[236px_1fr]">
      <aside className="flex flex-col gap-1 bg-bloc px-3.5 py-5 text-sur-bloc lg:sticky lg:top-0 lg:h-screen">
        <Link href="/" className="px-2.5 pb-4">
          <span className="block font-titre text-[22px] font-extrabold uppercase leading-none">
            Agora<span className="text-laterite-vif">.</span>Tech
          </span>
          <span className="etiquette !text-sur-bloc/60">Espace admin · IFT</span>
        </Link>
        {/* Sur téléphone : menu repliable. Sur ordinateur : barre latérale ouverte. */}
        <details className="group lg:hidden">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl bg-sur-bloc/10 px-3 text-sm font-semibold">
            Menu
            <span aria-hidden className="transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="pt-2">
            <LiensAdmin />
          </div>
        </details>
        <div className="hidden lg:block">
          <LiensAdmin />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-sur-bloc/5 p-2.5 lg:mt-auto">
          <Suspense fallback={<span className="h-4 w-24 animate-pulse rounded bg-sur-bloc/10" />}>
            <CarteAdmin />
          </Suspense>
          <BoutonTheme className="!h-9 !w-9 text-sur-bloc/80 hover:text-sur-bloc" />
          <BoutonDeconnexion className="!min-h-9 !px-3 text-xs text-sur-bloc/80" />
        </div>
      </aside>
      <div className="min-w-0 px-5 py-6 sm:px-8">{children}</div>
    </div>
  );
}
