import { io } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { cache, Suspense } from "react";
import { FilActivite } from "@/components/animation";
import { CompteurAnime, Reveler } from "@/components/animations";
import { Chargement } from "@/components/chargement";
import { GrilleCommunautes } from "@/components/communautes";
import { LienCompte, LiensPublics, NavigationMobile, PiedDePage } from "@/components/entete-public";
import { libellePlaces } from "@/components/evenements";
import { BoutonTheme } from "@/components/theme";
import { LienPilule, LogoAgora, Monogramme } from "@/components/ui";
import { chiffresAccueil } from "@/lib/accueil";
import { initiales, listerCommunautesPubliques, THEMES } from "@/lib/communautes";
import { evenementsAVenir, heure, jourDuMois, jourLong, maintenantMs, moisCourt } from "@/lib/evenements";
import { lireSession } from "@/lib/session";
import { accentCommunaute } from "@/lib/identite-communaute";
import { repereAgenda } from "@/lib/agenda-regles";
import { GalerieEvenements } from "@/components/galerie";
import { COMMUNAUTES_TERRAIN, GALERIE_TERRAIN, LOGO_DEVFEST_2026, logoCommunaute } from "@/lib/terrain";
import { FormulaireCandidature } from "./candidature/formulaire";
import styles from "./accueil.module.css";

const icones = {
  fleche: "M4 12h16m-6-6 6 6-6 6",
  recherche: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5",
  agenda: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h.5M8 17h1m3 0h1",
  groupe: "M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2.5 20c0-7 15-7 15 0M17 4.5a4 4 0 0 1 0 7.3m1 3.6q3.5 1 3.5 4.6",
  passeport: "M6 2.5h12q2 0 2 2v15q0 2-2 2H6q-2 0-2-2v-15q0-2 2-2ZM16 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM8 10h8m-4-4q-3 4 0 8 3-4 0-8M9 17.5h6",
  emploi: "M5 7h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V9q0-2 2-2ZM8 7V5q0-2 2-2h4q2 0 2 2v2M3 11q9 5 18 0m-9 1v3",
  micro: "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-4 0h8",
  coupe: "M6 3h12v5c0 10-12 10-12 0ZM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v4m-4 2h8m-6-2h4",
};

function Icone({ nom, taille = 20 }: { nom: keyof typeof icones; taille?: number }) {
  return (
    <svg aria-hidden width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d={icones[nom]} />
    </svg>
  );
}

function Entete() {
  return (
    <header className="bg-surface">
      <div className={`${styles.cadre} flex items-center justify-between gap-2 py-4 md:py-5`}>
        <Link href="/" aria-label="Agora Tech, accueil">
          <LogoAgora className="h-9 md:h-11" />
        </Link>
        <nav aria-label="Navigation de l'en-tête" className="hidden items-center text-[15px] font-semibold sm:flex">
          <Link href="/" aria-current="page" className="mx-4 hidden border-b-2 border-ift py-2 text-lien lg:block">Accueil</Link>
          <LiensPublics />
        </nav>
        <div className="flex items-center gap-1 text-sm font-semibold">
          <Link href="/recherche" aria-label="Rechercher" className="hidden size-11 place-items-center rounded-full hover:bg-fond sm:grid">
            <Icone nom="recherche" />
          </Link>
          <BoutonTheme className="text-encre-2 hover:text-lien" />
          <div className="sm:ml-3">
            <Suspense fallback={<div className="h-11 w-28 rounded-full bg-ift-doux" />}>
              <LienCompte pilule />
            </Suspense>
          </div>
        </div>
      </div>
    </header>
  );
}

async function LienPasseport() {
  const session = await lireSession();
  return (
    <LienPilule href={session ? "/mon-espace/passeport" : "/inscription"} variante="contour">
      {session ? "Mon passeport" : "Créer mon passeport"}
    </LienPilule>
  );
}

async function Collectif() {
  const communautes = await listerCommunautesPubliques();
  if (!communautes.length) return null;
  const couleurs = ["bg-bloc text-white", "bg-soleil text-black", "bg-ift text-white", "bg-action text-white"];
  return (
    <Link href="#communautes" className="inline-flex items-center gap-3 text-sm text-encre-2 hover:text-lien">
      <span aria-hidden className="flex -space-x-2">
        {communautes.slice(0, 4).map((c, i) => (
          <span key={c.slug} className={`grid size-9 place-items-center overflow-hidden rounded-full border-2 border-surface text-xs font-bold ${couleurs[i]}`}>
            {logoCommunaute(c) ? (
              // eslint-disable-next-line @next/next/no-img-element -- logos hébergés et compressés lors du dépôt
              <img src={logoCommunaute(c) ?? undefined} alt="" width="36" height="36" className="size-full bg-white object-contain" />
            ) : initiales(c.nom)}
          </span>
        ))}
      </span>
      <span><b className="text-encre">{communautes.length} communauté{communautes.length > 1 ? "s" : ""}</b> à découvrir</span>
    </Link>
  );
}

// Le visuel du haut et l'agenda partagent la même sélection pour la requête.
const rencontres = cache(async () => {
  await io();
  const maintenant = maintenantMs();
  const heureCourante = new Date(maintenant);
  heureCourante.setUTCMinutes(0, 0, 0);
  const liste = await evenementsAVenir(heureCourante.toISOString());
  return liste.filter((e) => e.fin.getTime() > maintenant).slice(0, 6);
});

function DateCourte({ date }: { date: Date }) {
  return (
    <time dateTime={date.toISOString()} aria-label={jourLong(date)} className="grid min-w-14 shrink-0 justify-items-center rounded-xl bg-ift-doux p-2 leading-none text-lien">
      <b className="text-2xl leading-none">{jourDuMois(date)}</b>
      <span className="mt-1 text-xs font-bold uppercase">{moisCourt(date)}</span>
    </time>
  );
}

async function ALaUne() {
  const [e] = await rencontres();
  if (!e) return null;
  return (
    <Link href={`/evenements/${e.slug}`} className={`${styles.une} group flex items-center gap-3 rounded-2xl bg-surface p-3.5 shadow-haute`}>
      <DateCourte date={e.debut} />
      <span className="min-w-0">
        <span className="text-xs font-semibold text-lien">{e.debut.getTime() <= maintenantMs() ? "En ce moment" : `À venir · ${heure(e.debut)}`}</span>
        <b className="line-clamp-2 leading-tight group-hover:text-lien">{e.titre}</b>
      </span>
      <Icone nom="fleche" />
    </Link>
  );
}

function Introduction() {
  return (
    <section aria-labelledby="titre-accueil" className="overflow-hidden bg-surface">
      <div className={`${styles.cadre} ${styles.introduction}`}>
        <div className="entree relative z-10 py-8 sm:py-12 lg:py-20">
          <p className={styles.legende}>Institut français du Togo</p>
          <h1 id="titre-accueil" className={styles.titre}>
            La tech de Lomé{" "}<br />
            <span className="text-accent">se retrouve <span className="relative whitespace-nowrap">ici.
              <svg aria-hidden viewBox="0 0 120 18" className="absolute -bottom-[0.08em] -left-[6%] w-[120%] fill-soleil">
                <path d="M2 12Q47 -2 115 4Q121 5 117 10Q64 8 6 18Z" />
              </svg>
            </span></span>
          </h1>
          <p className="mt-6 max-w-[28rem] text-[1.075rem] leading-relaxed text-encre-2 sm:text-lg">
            Ateliers, meetups et hackathons à l’IFT. Trouve ta prochaine rencontre, inscris-toi gratuitement et rejoins les communautés tech de Lomé.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <LienPilule href="/agenda">Voir l’agenda</LienPilule>
            <Suspense fallback={<span className="h-12 w-48 rounded-full bg-fond" />}>
              <LienPasseport />
            </Suspense>
          </div>
          <div className="mt-7 flex">
            <Suspense fallback={null}><Collectif /></Suspense>
          </div>
        </div>
        <div className={styles.visuel}>
          <svg aria-hidden width="0" height="0" className="absolute">
            <defs>
              <clipPath id="decoupe-photo" clipPathUnits="objectBoundingBox">
                <path d="M.32 0H1V1H.17C.025 1 -.03 .86 .02 .68L.19 .14Q.23 0 .32 0Z" />
              </clipPath>
            </defs>
          </svg>
          <Image src="/rencontres.webp" alt="Photo d’illustration : deux personnes examinent du code sur un écran." fill preload sizes="(min-width: 900px) 53vw, 100vw" className={styles.photo} />
          <Suspense fallback={null}><ALaUne /></Suspense>
        </div>
      </div>
    </section>
  );
}

const rubriques = [
  { icone: "agenda", href: "/agenda", titre: "Agenda", texte: "Les dates, les salles et les places disponibles." },
  { icone: "groupe", href: "/communautes", titre: "Communautés", texte: "Les collectifs de Lomé et leurs spécialités." },
  { icone: "passeport", href: "/mon-espace/passeport", titre: "Mon passeport", texte: "Ton QR d’entrée et tes attestations de participation." },
  { icone: "emploi", href: "/opportunites", titre: "Opportunités", texte: "Les offres et appels à candidatures du moment." },
  { icone: "micro", href: "/intervenants", titre: "Intervenants", texte: "Les personnes qui partagent leur savoir-faire." },
  { icone: "coupe", href: "/trophees", titre: "Trophées", texte: "Les votes et les lauréats des communautés tech." },
] as const;

function Explorer() {
  return (
    <section aria-labelledby="titre-explorer" className={`${styles.cadre} ${styles.section} grid items-start gap-8 lg:grid-cols-[1fr_2.4fr] lg:gap-12`}>
      <div>
        <p className={styles.legende}>Explorer Agora Tech</p>
        <h2 className={styles.titreSection} id="titre-explorer">Par où commencer ?</h2>
        <p className="mt-4 max-w-md text-encre-2">Viens apprendre, présenter un projet ou organiser un atelier avec ta communauté.</p>
        <a className={styles.lien} href="#inscrire-communaute">Inscrire ma communauté <Icone nom="fleche" taille={17} /></a>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        {rubriques.map((r) => (
          <Link key={r.href} href={r.href} className={styles.rubrique}>
            <span className={styles.picto}><Icone nom={r.icone} taille={22} /></span>
            <h3 className="text-lg font-bold tracking-tight">{r.titre}</h3>
            <p className="mt-1 text-sm leading-snug text-encre-2">{r.texte}</p>
            <Icone nom="fleche" taille={18} />
          </Link>
        ))}
      </div>
    </section>
  );
}

async function Agenda() {
  const [une, ...suivants] = await rencontres();
  if (!une) {
    return <p className="rounded-2xl bg-fond p-6 text-encre-2">Aucune date annoncée pour le moment. Les prochaines rencontres apparaîtront ici dès leur publication.</p>;
  }
  const maintenant = maintenantMs();
  const repere = (debut: Date) => debut.getTime() <= maintenant ? "En ce moment" : repereAgenda(debut, maintenant) ?? "À venir";
  const accent = accentCommunaute(une.communaute.couleurAccent);
  const organise = (c: typeof une.communaute) => c.statut === "validee"
    ? <Link className="inline-flex min-h-11 w-fit items-center font-bold underline underline-offset-4" href={`/communautes/${c.slug}`}>{c.nom}</Link>
    : <span className="font-bold">{c.nom}</span>;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
      <article className="relative grid min-w-0 gap-5 overflow-hidden rounded-[26px] border-t-8 bg-bloc p-5 text-white sm:p-8 lg:sticky lg:top-4" style={{ borderColor: accent }}>
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-60 rounded-full border-[30px] opacity-30" style={{ borderColor: accent }} />
        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-bloc">{repere(une.debut)}</span>
          <span className="text-sm font-bold text-laterite-vif">{une.format}</span>
        </div>
        <div className="relative">
          <time dateTime={une.debut.toISOString()} className="text-sm font-semibold capitalize text-white">{jourLong(une.debut)} · {heure(une.debut)}</time>
          <h3 className="mt-2 break-words font-titre text-4xl font-extrabold uppercase leading-none sm:text-5xl">
            <Link href={`/evenements/${une.slug}`} className="hover:underline focus-visible:outline-white">{une.titre}</Link>
          </h3>
          <p className="mt-3 text-sm text-white">{une.salle?.nom ?? "Institut français du Togo"} · {libellePlaces(une.capacite, une._count.inscriptions)}</p>
        </div>
        <div className="relative flex flex-wrap items-center gap-3 border-t border-white/40 pt-4">
          <Monogramme texte={initiales(une.communaute.nom)} logo={logoCommunaute(une.communaute)} />
          <div><p className="text-sm text-white">Organisé par</p>{organise(une.communaute)}</div>
          <Link href={`/evenements/${une.slug}`} aria-label={`Voir l’événement : ${une.titre}`} className="ml-auto inline-flex size-11 items-center justify-center rounded-full bg-white text-bloc"><Icone nom="fleche" /></Link>
        </div>
      </article>
      {suivants.length > 0 && <ul aria-label="Autres rendez-vous à venir" className="grid min-w-0 gap-3">
        {suivants.map(e => (
          <li key={e.slug} className="flex min-w-0 items-start gap-3 rounded-2xl border border-trait border-s-4 bg-fond p-3 sm:p-4" style={{ borderInlineStartColor: accentCommunaute(e.communaute.couleurAccent) }}>
            <DateCourte date={e.debut} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-lien">{repere(e.debut)} · {e.format} · {heure(e.debut)}</p>
              <h3 className="mt-1 break-words text-lg leading-tight font-bold"><Link href={`/evenements/${e.slug}`} className="hover:text-lien hover:underline">{e.titre}</Link></h3>
              <div className="text-sm text-encre-2">{organise(e.communaute)} <span className="block">{libellePlaces(e.capacite, e._count.inscriptions)}</span></div>
            </div>
          </li>
        ))}
      </ul>}
    </div>
  );
}

// Galerie « Sur le terrain » : photos réelles des rendez-vous tech de Lomé et logos des communautés repérées.
function SurLeTerrain() {
  return (
    <section aria-labelledby="titre-terrain" className="bg-surface">
      <div className={`${styles.cadre} ${styles.section}`}>
        <div className={styles.enteteSection}>
          <div className="max-w-2xl">
            <p className={styles.legende}>Sur le terrain</p>
            <h2 id="titre-terrain" className={styles.titreSection}>La tech de Lomé, en images</h2>
            <p className="mt-4 text-encre-2">Festivals, conférences et ateliers : quelques moments forts des communautés qui font vivre la tech à Lomé.</p>
          </div>
        </div>
        <GalerieEvenements photos={GALERIE_TERRAIN} />
        <div className="mt-8 flex flex-col gap-4 border-t border-trait pt-6 md:flex-row md:items-center md:justify-between">
          <p className="etiquette shrink-0">Ils animent la scène locale</p>
          <ul className="flex flex-wrap items-center gap-2.5">
            {COMMUNAUTES_TERRAIN.map((c) => (
              <li key={c.slug}>
                <a href={c.site} target="_blank" rel="noopener noreferrer" title={`${c.nom} (site officiel)`} className="flex min-h-12 items-center gap-2.5 rounded-full border border-trait bg-surface py-1.5 pl-1.5 pr-4 text-sm font-bold hover:border-ift hover:text-lien">
                  {/* eslint-disable-next-line @next/next/no-img-element -- logo local déjà réduit */}
                  <img src={c.logo} alt="" width="36" height="36" className="size-9 rounded-full bg-white object-contain ring-1 ring-trait" />
                  {c.nom}
                </a>
              </li>
            ))}
            <li>
              <a href="https://devfest.gdglome.org/" target="_blank" rel="noopener noreferrer" title="DevFest Lomé 2026 (site officiel)" className="flex min-h-12 items-center rounded-full bg-[#161519] px-4 py-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- logo local déjà réduit */}
                <img src={LOGO_DEVFEST_2026} alt="DevFest Lomé 2026" width="68" height="40" className="h-9 w-auto" />
              </a>
            </li>
          </ul>
        </div>
        <p className="mt-4 text-xs text-encre-2">
          Photos : TDEV / Secrets de la Tech, Python Togo, GDG Lomé ; jardin de l’IFT : AKE Amazan, Wikimedia Commons,{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">CC BY-SA 4.0</a>.
          Logos et photos appartiennent à leurs communautés.
        </p>
      </div>
    </section>
  );
}

async function Chiffres() {
  const c = await chiffresAccueil();
  const chiffres = [
    [c.evenements, "Événements"], [c.participants, "Participants vérifiés"],
    [c.communautes, "Communautés"], [c.attestations, "Attestations délivrées"],
  ] as const;
  if (!chiffres.some(([n]) => n > 0)) return null;
  return (
    <dl className="mt-7 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-trait pt-6">
      {chiffres.map(([valeur, libelle]) => (
        <div key={libelle} className="flex flex-col-reverse gap-1">
          <dt className="text-sm text-encre-2">{libelle}</dt>
          <dd className="text-3xl leading-none font-bold text-accent"><CompteurAnime valeur={valeur} /></dd>
        </div>
      ))}
    </dl>
  );
}

async function CommunautesAccueil() {
  const communautes = (await listerCommunautesPubliques()).slice(0, 6);
  if (!communautes.length) return <p>Les premières communautés apparaîtront ici après validation par l’IFT.</p>;
  return <GrilleCommunautes communautes={communautes} />;
}

function Candidature() {
  return (
    <section id="inscrire-communaute" aria-labelledby="titre-candidature" className="scroll-mt-6 bg-bloc text-white">
      <div className={`${styles.cadre} ${styles.section}`}>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className={`${styles.legende} !text-white`}>Organiser une rencontre</p>
            <h2 id="titre-candidature" className={`${styles.titreSection} !text-white`}>Tu animes une communauté tech ?</h2>
            <p className="mt-4 max-w-xl text-white/90">Une fois ta communauté validée, tu peux publier ses événements sur Agora Tech et réserver gratuitement une salle à l’Institut.</p>
          </div>
          <LienPilule href="#formulaire-candidature" variante="clair">
            Inscrire ma communauté
          </LienPilule>
        </div>
      </div>
      <div className="bg-fond text-encre">
        <div className={`${styles.cadre} ${styles.section} grid items-start gap-8 lg:grid-cols-[1fr_2fr]`}>
          <div>
            <h3 id="formulaire-candidature" className="scroll-mt-8 text-3xl font-bold tracking-tight">Candidature d’une communauté</h3>
            <p className="mt-3 text-encre-2">L’IFT examine chaque candidature et répond par e-mail au contact indiqué.</p>
          </div>
          <div className="min-w-0 rounded-2xl border border-trait bg-surface p-5 sm:p-8 [&_input]:min-w-0 [&_textarea]:min-w-0">
            <FormulaireCandidature themes={THEMES} />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Accueil() {
  return (
    <>
      <Entete />
      <main className="flex-1">
        <Introduction />
        <section id="agenda" aria-labelledby="titre-agenda" className="scroll-mt-6 bg-surface">
          <div className={`${styles.cadre} ${styles.section}`}>
            <div className={styles.enteteSection}>
              <div>
                <p className={styles.legende}>À l’affiche</p>
                <h2 id="titre-agenda" className={styles.titreSection}>Prochains événements</h2>
              </div>
              <Link href="/agenda" className={styles.lien}>Tout l’agenda <Icone nom="fleche" /></Link>
            </div>
            <Suspense fallback={<Chargement lignes={2} />}><Agenda /></Suspense>
          </div>
        </section>
        <Explorer />
        <section aria-labelledby="titre-ift" className="bg-ift-doux/60">
          <div className={`${styles.cadre} grid items-stretch md:grid-cols-2`}>
            <div className={styles.atelier}>
              <Image src="/atelier.webp" alt="Photo d’illustration : un atelier informatique à Accra." fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
            </div>
            <div data-revele className={`${styles.section} md:pl-12 lg:pl-20`}>
              <p className={styles.legende}>L’Institut français du Togo</p>
              <h2 id="titre-ift" className={styles.titreSection}>Un lieu pour apprendre ensemble.</h2>
              <p className="mt-4 leading-relaxed text-encre-2">À Lomé, l’Institut ouvre ses salles aux communautés tech. Inscris-toi à un événement, présente le QR de ton passeport à l’entrée et retrouve ensuite ton attestation dans ton espace.</p>
              <Link href="/lieux" className={styles.lien}>Découvrir les lieux <Icone nom="fleche" /></Link>
              <Suspense fallback={<Chargement lignes={1} />}><Chiffres /></Suspense>
            </div>
          </div>
        </section>
        <SurLeTerrain />
        <section id="communautes" aria-labelledby="titre-communautes" className={`${styles.cadre} ${styles.section} scroll-mt-6`}>
          <div className={styles.enteteSection}>
            <div>
              <p className={styles.legende}>Le réseau</p>
              <h2 id="titre-communautes" className={styles.titreSection}>Les communautés de Lomé</h2>
            </div>
            <Link href="/communautes" className={styles.lien}>Toutes les communautés <Icone nom="fleche" /></Link>
          </div>
          <Suspense fallback={<Chargement lignes={2} />}><CommunautesAccueil /></Suspense>
          <Suspense fallback={null}><FilActivite /></Suspense>
        </section>
        <Candidature />
      </main>
      <PiedDePage />
      <Suspense fallback={null}><NavigationMobile /></Suspense>
      <Reveler />
    </>
  );
}
