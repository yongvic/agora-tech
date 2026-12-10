import Link from "next/link";
import { Suspense } from "react";
import { Carte, LienPilule, Logo } from "@/components/ui";
import { lireSession } from "@/lib/session";
import { GrilleCommunautes } from "@/components/communautes";
import { ProchainsEvenements } from "@/components/agenda";
import { Chargement } from "@/components/chargement";
import { LienCompte } from "@/components/entete-public";
import { listerCommunautesPubliques, THEMES } from "@/lib/communautes";
import { FormulaireCandidature } from "./candidature/formulaire";
import { FilActivite } from "@/components/animation";
import { BoutonTheme } from "@/components/theme";

async function BoutonPasseport() {
  if (await lireSession()) return null;
  return (
    <Link href="/inscription" className="inline-flex min-h-12 items-center rounded-full border-2 border-sur-bloc/30 px-5 font-bold">
      Créer mon passeport
    </Link>
  );
}

// Six communautés validées (lecture en cache, vidée à chaque validation ou modification).
async function CommunautesAccueil() {
  const communautes = (await listerCommunautesPubliques()).slice(0, 6);
  if (communautes.length === 0) {
    return (
      <Carte className="p-6">
        <p className="etiquette">Bientôt</p>
        <p className="mt-2 text-encre-2">Les premières communautés apparaîtront ici dès leur validation par l&apos;IFT.</p>
      </Carte>
    );
  }
  return <GrilleCommunautes communautes={communautes} />;
}

// Accueil public (P-01). Étape 1 : la structure et les états vides ; les données réelles arrivent aux étapes 2 et 3.
export default function Accueil() {
  return (
    <>
      <header className="rounded-b-[34px] bg-bloc px-5 pb-8 text-sur-bloc sm:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between py-5">
          <Logo surBloc />
          <nav aria-label="Navigation principale" className="flex items-center gap-2 text-sm font-semibold">
            <Link href="/agenda" className="hidden rounded-full px-4 py-2.5 text-sur-bloc/80 hover:text-sur-bloc sm:inline-block">
              Agenda
            </Link>
            <Link href="/communautes" className="hidden rounded-full px-4 py-2.5 text-sur-bloc/80 hover:text-sur-bloc sm:inline-block">
              Communautés
            </Link>
            <Link href="/opportunites" className="hidden rounded-full px-4 py-2.5 text-sur-bloc/80 hover:text-sur-bloc lg:inline-block">
              Opportunités
            </Link>
            <Link href="/trophees" className="hidden rounded-full px-4 py-2.5 text-sur-bloc/80 hover:text-sur-bloc lg:inline-block">
              Trophées
            </Link>
            <BoutonTheme className="text-sur-bloc/80 hover:text-sur-bloc" />
            <Link href="/recherche" aria-label="Rechercher" className="grid h-10 w-10 place-items-center rounded-full text-sur-bloc/80 hover:text-sur-bloc">
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </Link>
            <Suspense fallback={<span className="inline-block h-10 w-28 rounded-full bg-sur-bloc/10" />}>
              <LienCompte />
            </Suspense>
          </nav>
        </div>
        <div className="mx-auto max-w-6xl pt-6 pb-2 sm:pt-12">
          <p className="etiquette !text-sur-bloc/60">Lomé · Communautés tech · Institut français du Togo</p>
          <h1 className="titre mt-3 max-w-3xl text-5xl sm:text-7xl">
            La place des communautés <em>tech</em> de Lomé
          </h1>
          <p className="mt-5 max-w-xl text-sur-bloc/75">
            Les événements accueillis à l&apos;IFT, les communautés qui les font vivre, et leur impact, réunis au même endroit.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LienPilule href="#agenda" variante="clair">
              Voir l&apos;agenda
            </LienPilule>
            <Suspense fallback={null}>
              <BoutonPasseport />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <section id="agenda" aria-labelledby="titre-agenda" className="scroll-mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="titre-agenda" className="titre text-2xl">
              Prochains <em>événements</em>
            </h2>
            <Link href="/agenda" className="shrink-0 text-sm font-bold text-lien">
              Tout l&apos;agenda →
            </Link>
          </div>
          <div className="mt-4">
            <Suspense fallback={<Chargement lignes={2} />}>
              <ProchainsEvenements limite={6} vide="Les premiers événements apparaîtront ici dès que l'IFT aura validé leur réservation de salle." />
            </Suspense>
          </div>
        </section>

        <Suspense fallback={null}>
          <FilActivite />
        </Suspense>

        <section id="communautes" aria-labelledby="titre-communautes" className="mt-10 scroll-mt-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="titre-communautes" className="titre text-2xl">
              Les <em>communautés</em>
            </h2>
            <Link href="/communautes" className="shrink-0 text-sm font-bold text-lien">
              Tout voir →
            </Link>
          </div>
          <div className="mt-4">
            <CommunautesAccueil />
          </div>
        </section>

        <section id="inscrire-communaute" aria-labelledby="titre-candidature" className="mt-12 scroll-mt-6">
          <Carte className="p-6 sm:p-8">
            <p className="etiquette">Vous animez une communauté tech ?</p>
            <h2 id="titre-candidature" className="titre mt-2 text-3xl">
              Inscrire ma <em>communauté</em>
            </h2>
            <p className="mt-2 mb-6 max-w-2xl text-sm text-encre-2">
              L&apos;IFT examine chaque candidature. Une fois validée, la communauté a sa page publique et peut réserver les
              salles de l&apos;Institut pour ses événements.
            </p>
            <FormulaireCandidature themes={THEMES} />
          </Carte>
        </section>
      </main>

      <footer className="border-t border-trait px-5 py-6 sm:px-10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 text-sm text-encre-2">
          <span>Agora Tech · avec l&apos;Institut français du Togo</span>
          <span className="flex gap-4">
            <Link href="/confidentialite">Confidentialité</Link>
            <Link href="/conditions">Conditions</Link>
            <Link href="/partenaire/devenir">Devenir partenaire</Link>
            <a href="https://github.com/yongvic/agora-tech" className="etiquette">
              Code open source
            </a>
          </span>
        </div>
      </footer>
    </>
  );
}
