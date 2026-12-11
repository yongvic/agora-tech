import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { FilActivite } from "@/components/animation";
import { CompteurAnime, Reveler } from "@/components/animations";
import { ProchainsEvenements } from "@/components/agenda";
import { Chargement } from "@/components/chargement";
import { GrilleCommunautes } from "@/components/communautes";
import { LienCompte, LiensPublics, NavigationMobile, PiedDePage } from "@/components/entete-public";
import { BoutonTheme } from "@/components/theme";
import { Carte, LienPilule, Logo, LogoAgora } from "@/components/ui";
import { chiffresAccueil } from "@/lib/accueil";
import { initiales, listerCommunautesPubliques, THEMES } from "@/lib/communautes";
import { evenementsAVenir, heure, jourCourt, maintenantMs } from "@/lib/evenements";
import { lireSession } from "@/lib/session";
import { FormulaireCandidature } from "./candidature/formulaire";

// Accueil public (P-01), refonte du 11/12 : style « agence » clair (référence fournie par l'équipe),
// aux couleurs d'Agora Tech et avec les vraies données (événements, communautés, chiffres).
// Ordre : promesse et action, trois usages, prochains événements, le lieu, les communautés,
// les chiffres, puis l'appel aux communautés avec le formulaire.

const trait = "fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]";
const Icones = {
  agenda: (
    <svg viewBox="0 0 32 32" aria-hidden className={`h-8 w-8 ${trait}`}>
      <rect x="4" y="6.5" width="24" height="21" rx="4" />
      <path d="M4 13h24M11 3.5v5M21 3.5v5M10 19h4M18 19h4M10 23h4" />
    </svg>
  ),
  communautes: (
    <svg viewBox="0 0 32 32" aria-hidden className={`h-8 w-8 ${trait}`}>
      <circle cx="12" cy="11" r="4.5" />
      <circle cx="23" cy="13" r="3.5" />
      <path d="M4 26c.8-4.5 4-7 8-7s7.2 2.5 8 7M20 20.5c3.6-.6 6.6 1.3 7.6 5" />
    </svg>
  ),
  passeport: (
    <svg viewBox="0 0 32 32" aria-hidden className={`h-8 w-8 ${trait}`}>
      <rect x="6" y="3.5" width="20" height="25" rx="3.5" />
      <rect x="11" y="9" width="10" height="10" rx="1.5" />
      <path d="M11 23.5h10" />
    </svg>
  ),
  coche: (
    <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 shrink-0">
      <circle cx="12" cy="12" r="11" className="fill-laterite" />
      <path d="m7.5 12.3 3 3 6-6.3" className="fill-none stroke-white stroke-[2.4] [stroke-linecap:round] [stroke-linejoin:round]" />
    </svg>
  ),
};

async function BoutonPasseport() {
  if (await lireSession()) return null;
  return (
    <Link href="/inscription" className="bouton-anime inline-flex min-h-12 items-center rounded-full border-[1.5px] border-trait bg-surface px-6 font-bold">
      Créer mon passeport
    </Link>
  );
}

// L'appareil du héros : un ordinateur qui affiche les vrais prochains événements, et un téléphone avec le passeport.
// Le disque orange est dessiné ici, centré derrière l'ordinateur : il reste aligné à toutes les largeurs
// (il était accroché à la section et l'ordinateur en débordait selon l'écran). Le téléphone est posé en bas
// à droite, sur la fin des lignes, pour ne jamais cacher l'heure ni le début des titres.
async function Appareil() {
  await io();
  const maintenant = new Date(maintenantMs());
  maintenant.setUTCMinutes(0, 0, 0);
  const evenements = (await evenementsAVenir(maintenant.toISOString(), 3)).slice(0, 3);
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[560px] select-none px-2 pt-6 pb-16 sm:px-6">
      <div className="pointer-events-none absolute top-1/2 left-1/2 aspect-square h-[108%] max-w-none -translate-x-1/2 -translate-y-1/2 rounded-full lg:h-auto lg:w-[112%] bg-laterite/90" />
      <div className="pointer-events-none absolute bottom-[6%] left-[2%] h-14 w-14 rounded-full bg-[radial-gradient(circle_at_30%_30%,#f2915f,#c2410c_60%,#7c2d12)] shadow-haute sm:h-16 sm:w-16" />
      <div className="flotte relative" style={{ ["--delai" as string]: "0.4s" }}>
        <div className="rounded-[20px] border-[9px] border-[#1d2436] bg-surface shadow-haute ring-1 ring-white/10">
          <div className="flex items-center justify-between border-b border-trait px-4 py-2.5">
            <LogoAgora className="h-6" />
            <span className="flex gap-3 text-[11px] font-semibold text-encre-2">
              <span className="text-encre">Agenda</span>
              <span>Communautés</span>
              <span className="hidden sm:inline">Trophées</span>
            </span>
          </div>
          <div className="grid gap-2 p-4">
            <p className="titre text-2xl">
              Prochains <em>événements</em>
            </p>
            {evenements.map((e) => (
              <div key={e.slug} className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2.5 rounded-xl bg-fond px-3 py-2 pr-[24%]">
                <span className="text-center">
                  <b className="block font-mono text-xs">{heure(e.debut).replace(" h ", ":")}</b>
                  <span className="block text-[10px] text-encre-2">{jourCourt(e.debut)}</span>
                </span>
                <span className="min-w-0">
                  <b className="block truncate font-titre text-sm font-bold uppercase">{e.titre}</b>
                  <span className="block truncate text-[11px] text-encre-2">{e.communaute.nom}</span>
                </span>
              </div>
            ))}
            {/* Agenda encore vide : les formats accueillis, en lignes estompées, plutôt qu'un écran vide. */}
            {evenements.length === 0 &&
              ["Ateliers", "Meetups", "Hackathons"].map((f, i) => (
                <div key={f} className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-2.5 rounded-xl bg-fond px-3 py-2 pr-[24%]" style={{ opacity: 1 - i * 0.22 }}>
                  <span className="mx-auto h-5 w-8 rounded bg-trait" />
                  <span className="min-w-0">
                    <b className="block font-titre text-sm font-bold uppercase">{f}</b>
                    <span className="block text-[11px] text-encre-2">{i === 0 ? "Les dates arrivent bientôt" : "À l'Institut français du Togo"}</span>
                  </span>
                </div>
              ))}
          </div>
        </div>
        <div className="mx-[-5%] h-3.5 rounded-b-[14px] bg-gradient-to-b from-[#3a4256] to-[#1d2436]" />
      </div>
      {/* Téléphone avec le passeport : devant l'ordinateur, en bas à droite, il flotte à son propre rythme. */}
      <div className="flotte absolute right-0 bottom-0 w-[27%] min-w-[96px] rotate-[4deg] sm:right-1" style={{ ["--delai" as string]: "1.6s" }}>
        <div className="rounded-[22px] border-[6px] border-[#1d2436] bg-white p-2.5 shadow-haute">
          <p className="font-titre text-[11px] font-extrabold uppercase text-[#14213d]">Mon passeport</p>
          <svg viewBox="0 0 7 7" className="mt-1.5 w-full" shapeRendering="crispEdges">
            {[0b1110111, 0b1010101, 0b1110111, 0b0001000, 0b1101011, 0b0110100, 0b1011101].flatMap((ligne, y) =>
              Array.from({ length: 7 }, (_, x) => ((ligne >> (6 - x)) & 1 ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#14213d" /> : null)),
            )}
          </svg>
          <p className="mt-1.5 rounded-full bg-laterite py-1 text-center text-[9px] font-bold text-white">QR d&apos;entrée</p>
        </div>
      </div>
    </div>
  );
}

// Six communautés validées (lecture en cache, vidée à chaque validation ou modification).
async function CommunautesAccueil() {
  const communautes = (await listerCommunautesPubliques()).slice(0, 6);
  if (communautes.length === 0) {
    return (
      <Carte className="p-6">
        <p className="font-semibold">Les premières communautés arrivent</p>
        <p className="mt-1 text-sm text-encre-2">Elles apparaîtront ici dès leur validation par l&apos;IFT.</p>
      </Carte>
    );
  }
  return <GrilleCommunautes communautes={communautes} />;
}

// Le lieu et la promesse, avec une mosaïque des vraies communautés et leur nombre en encart.
async function APropos() {
  const [communautes, chiffres] = await Promise.all([listerCommunautesPubliques(), chiffresAccueil()]);
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr]">
      <div data-revele>
        <p className="etiquette !text-lien">L&apos;Institut français du Togo</p>
        <h2 className="titre mt-2 text-4xl sm:text-5xl">
          Un lieu, des salles, et des communautés qui <em>font bouger</em> Lomé
        </h2>
        <p className="mt-4 max-w-xl text-encre-2">
          L&apos;IFT ouvre ses salles aux communautés tech. Agora Tech réunit tout au même endroit : réserver, publier, s&apos;inscrire, entrer
          avec son QR, puis garder une trace de ce qu&apos;on a appris.
        </p>
        <ul className="mt-6 grid gap-3">
          {[
            "Des salles de l'IFT pour vos ateliers, meetups et hackathons",
            "Inscription gratuite et rappel la veille",
            "Entrée rapide avec le QR du passeport, même sans réseau",
            "Attestation de participation vérifiable en ligne",
          ].map((t, i) => (
            <li key={t} data-revele style={{ ["--delai" as string]: `${0.08 * i}s` }} className="flex items-center gap-3 font-semibold">
              {Icones.coche}
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div data-revele className="relative" style={{ ["--delai" as string]: "0.15s" }}>
        <div className="grid grid-cols-3 gap-3 rounded-[28px] bg-bloc p-5 sm:p-7">
          {(communautes.length ? communautes.slice(0, 9) : Array.from({ length: 6 }, (_, i) => ({ slug: `vide-${i}`, nom: "" }))).map((c, i) => (
            <span
              key={c.slug}
              className={`grid aspect-square place-items-center rounded-2xl font-titre text-2xl font-extrabold ${i % 4 === 1 ? "bg-laterite text-white" : "bg-sur-bloc/10 text-sur-bloc"}`}
              title={c.nom || undefined}
            >
              {c.nom ? initiales(c.nom) : ""}
            </span>
          ))}
        </div>
        <div className="flotte absolute -right-2 -bottom-8 grid min-w-[140px] rounded-[22px] bg-laterite px-5 py-4 text-white shadow-haute sm:-right-6">
          <b className="font-titre text-5xl leading-none font-extrabold">
            <CompteurAnime valeur={chiffres.communautes} />
          </b>
          <span className="text-sm font-semibold">communauté{chiffres.communautes > 1 ? "s" : ""} accueillie{chiffres.communautes > 1 ? "s" : ""}</span>
        </div>
      </div>
    </div>
  );
}

async function Chiffres() {
  const c = await chiffresAccueil();
  const tuiles = [
    { valeur: c.evenements, libelle: "événements à l'IFT", icone: Icones.agenda },
    { valeur: c.participants, libelle: "participants vérifiés", icone: Icones.passeport },
    { valeur: c.communautes, libelle: "communautés", icone: Icones.communautes },
    { valeur: c.attestations, libelle: "attestations délivrées", icone: Icones.coche },
  ];
  return (
    <Carte className="grid grid-cols-2 gap-6 p-6 sm:p-8 lg:grid-cols-4">
      {tuiles.map((t, i) => (
        <div key={t.libelle} data-revele style={{ ["--delai" as string]: `${0.08 * i}s` }} className="flex items-center gap-3">
          <span className="text-lien">{t.icone}</span>
          <span>
            <b className="block font-titre text-4xl leading-none font-extrabold">
              <CompteurAnime valeur={t.valeur} />
            </b>
            <span className="text-sm text-encre-2">{t.libelle}</span>
          </span>
        </div>
      ))}
    </Carte>
  );
}

export default function Accueil() {
  return (
    <>
      <header className="relative z-10 px-5 sm:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 py-4 sm:py-5">
          <Logo />
          <nav aria-label="Navigation de l'en-tête" className="flex items-center gap-1 text-sm font-semibold">
            <LiensPublics />
            <BoutonTheme className="text-encre-2 hover:text-encre" />
            <Link href="/recherche" aria-label="Rechercher" className="hidden h-11 w-11 place-items-center rounded-full text-encre-2 hover:text-encre sm:grid">
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </Link>
            <span className="hidden sm:inline">
              <Suspense fallback={<span className="inline-block h-11 w-32 rounded-full bg-laterite/30" />}>
                <LienCompte surBloc={false} pilule />
              </Suspense>
            </span>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* ─── Héros ─── */}
        <section aria-labelledby="titre-accueil" className="relative overflow-hidden px-5 pt-4 pb-20 sm:px-10 sm:pt-8 sm:pb-28">
          {/* Décor : trame de points. Le disque et la sphère sont dessinés avec l'ordinateur (Appareil). */}
          <div aria-hidden className="pointer-events-none absolute top-6 left-[38%] hidden h-24 w-28 bg-[radial-gradient(circle,var(--laterite)_1.5px,transparent_2px)] bg-[length:14px_14px] opacity-40 lg:block" />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <p className="entree etiquette !text-lien">Lomé · Institut français du Togo</p>
              <h1 id="titre-accueil" className="entree titre mt-3 text-5xl sm:text-7xl" style={{ ["--delai" as string]: "0.08s" }}>
                La place des communautés <em>tech</em> de Lomé.
              </h1>
              <p className="entree mt-5 max-w-lg text-lg text-encre-2" style={{ ["--delai" as string]: "0.16s" }}>
                Les ateliers, meetups et hackathons accueillis à l&apos;IFT, les communautés qui les font vivre, et ton passeport pour y
                entrer. Gratuit.
              </p>
              <div className="entree mt-8 flex flex-wrap gap-3" style={{ ["--delai" as string]: "0.24s" }}>
                <LienPilule href="/agenda">Voir l&apos;agenda</LienPilule>
                <Suspense fallback={null}>
                  <BoutonPasseport />
                </Suspense>
              </div>
            </div>
            <div className="entree" style={{ ["--delai" as string]: "0.3s" }}>
              <Suspense fallback={<div className="mx-auto aspect-[16/12] w-full max-w-[560px] rounded-full bg-laterite/30" />}>
                <Appareil />
              </Suspense>
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-20 px-5 pb-16 sm:px-10">
          {/* ─── Trois usages ─── */}
          <section aria-label="Ce que propose Agora Tech" className="-mt-8 grid gap-6 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-trait">
            {[
              { icone: Icones.agenda, titre: "Agenda", texte: "Tous les événements tech de l'IFT, avec les places restantes.", href: "/agenda", lien: "Voir l'agenda" },
              { icone: Icones.communautes, titre: "Communautés", texte: "Les communautés de Lomé, leurs thèmes et leur historique.", href: "/communautes", lien: "Découvrir" },
              { icone: Icones.passeport, titre: "Passeport", texte: "Ton QR d'entrée, tes attestations et tes avis au même endroit.", href: "/mon-espace/passeport", lien: "Mon passeport" },
            ].map((s, i) => (
              <div key={s.titre} data-revele style={{ ["--delai" as string]: `${0.1 * i}s` }} className="sm:px-8 sm:first:pl-0">
                <span className="text-lien">{s.icone}</span>
                <h2 className="mt-3 font-titre text-2xl leading-tight font-extrabold uppercase">{s.titre}</h2>
                <p className="mt-1 text-sm text-encre-2">{s.texte}</p>
                <Link href={s.href} className="group mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-lien">
                  {s.lien}
                  <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
                </Link>
              </div>
            ))}
          </section>

          {/* ─── Prochains événements ─── */}
          <section id="agenda" aria-labelledby="titre-agenda" className="scroll-mt-6">
            <div data-revele className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="etiquette !text-lien">À l&apos;affiche</p>
                <h2 id="titre-agenda" className="titre mt-1 text-4xl">
                  Prochains <em>événements</em>
                </h2>
              </div>
              <Link href="/agenda" className="group inline-flex min-h-11 items-center gap-1 text-sm font-bold text-lien">
                Tout l&apos;agenda <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </div>
            <div data-revele className="mt-5" style={{ ["--delai" as string]: "0.1s" }}>
              <Suspense fallback={<Chargement lignes={2} />}>
                <ProchainsEvenements limite={6} vide="Les premiers événements apparaîtront ici dès que l'IFT aura validé leur réservation de salle." />
              </Suspense>
            </div>
          </section>

          {/* ─── Le lieu ─── */}
          <section aria-label="L'Institut français du Togo et Agora Tech" className="rounded-[32px] bg-surface p-6 shadow-carte sm:p-10">
            <Suspense fallback={<Chargement lignes={3} />}>
              <APropos />
            </Suspense>
          </section>

          {/* ─── Communautés ─── */}
          <section id="communautes" aria-labelledby="titre-communautes" className="scroll-mt-6">
            <div data-revele className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="etiquette !text-lien">Qui fait vivre l&apos;agenda</p>
                <h2 id="titre-communautes" className="titre mt-1 text-4xl">
                  Les <em>communautés</em>
                </h2>
              </div>
              <Link href="/communautes" className="group inline-flex min-h-11 items-center gap-1 text-sm font-bold text-lien">
                Toutes les communautés <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </div>
            <div data-revele className="mt-5" style={{ ["--delai" as string]: "0.1s" }}>
              <CommunautesAccueil />
            </div>
          </section>

          <Suspense fallback={null}>
            <FilActivite />
          </Suspense>

          {/* ─── Chiffres ─── */}
          <section aria-label="Agora Tech en chiffres">
            <Suspense fallback={<Chargement lignes={1} />}>
              <Chiffres />
            </Suspense>
          </section>

          {/* ─── Appel aux communautés ─── */}
          <section id="inscrire-communaute" aria-labelledby="titre-candidature" className="scroll-mt-6">
            <div data-revele className="relative overflow-hidden rounded-[32px] bg-laterite p-8 text-white sm:p-12">
              <div aria-hidden className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-white/10" />
              <div aria-hidden className="pointer-events-none absolute top-6 right-24 h-16 w-16 rounded-full bg-white/10" />
              <p className="etiquette !text-white/80">Vous animez une communauté tech ?</p>
              <h2 id="titre-candidature" className="mt-2 max-w-2xl font-titre text-4xl leading-[0.95] font-extrabold uppercase sm:text-5xl">
                Faisons vivre l&apos;IFT ensemble
              </h2>
              <p className="mt-3 max-w-xl text-white/90">
                Une fois votre communauté validée, elle a sa page publique et peut réserver gratuitement les salles de l&apos;Institut.
              </p>
              <a href="#formulaire-candidature" className="bouton-anime mt-6 inline-flex min-h-12 items-center gap-3 rounded-full bg-white pr-1.5 pl-5 font-bold text-[#c2410c]">
                Inscrire ma communauté
                <span className="fleche grid h-9 w-9 place-items-center rounded-full bg-laterite text-white" aria-hidden>
                  →
                </span>
              </a>
            </div>
            <Carte className="mt-6 p-6 sm:p-8">
              <h3 id="formulaire-candidature" className="titre scroll-mt-6 text-2xl">
                Candidature d&apos;une <em>communauté</em>
              </h3>
              <p className="mt-2 mb-6 max-w-2xl text-sm text-encre-2">L&apos;IFT examine chaque candidature et répond par email au contact indiqué.</p>
              <FormulaireCandidature themes={THEMES} />
            </Carte>
          </section>
        </div>
      </main>

      <PiedDePage />
      <Suspense fallback={null}>
        <NavigationMobile />
      </Suspense>
      <Reveler />
    </>
  );
}
