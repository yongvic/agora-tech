import { io } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { JaugePlaces } from "@/components/evenements";
import { evenementsAVenir, evenementsDuMois, heure, jourLong, maintenantMs, moisCourt } from "@/lib/evenements";
import { repereAgenda } from "@/lib/agenda-regles";
import { accentCommunaute } from "@/lib/identite-communaute";
import { initiales } from "@/lib/communautes";
import { IMAGES_TERRAIN, visuelLogoCommunaute, tempsFortsTerrain } from "@/lib/terrain";

// Agenda public (refonte du 17/12) : frise par jour avec pastilles de date, cartes lisibles avec le logo de la
// communauté, et calendrier du mois. ListeParJour / LigneEvenement (evenements.tsx) restent inchangés pour
// les autres pages.

// Au-delà de ce nombre d'événements à venir, les filtres par thème aident à trouver ; en dessous, ils encombrent.
const SEUIL_FILTRES = 4;

const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const JOURS_COURTS = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const cleMois = (a: number, m: number) => a + "-" + String(m + 1).padStart(2, "0");
const cleJour = (d: Date) => d.toISOString().slice(0, 10); // Lomé = UTC
const hhmm = (d: Date) => heure(d).replace(" h ", ":");

type CommunauteAgenda = { nom: string; slug?: string; logo?: string | null; couleurAccent?: string | null };

type EvenementAgenda = {
  slug: string;
  titre: string;
  format: string;
  debut: Date;
  fin: Date;
  capacite?: number;
  affiche?: string | null;
  themes?: string[];
  salle?: { nom: string } | null;
  communaute: CommunauteAgenda;
  _count?: { inscriptions: number };
};

// Petit logo rond de la communauté (logo envoyé, logo officiel repéré, sinon initiales).
function PastilleCommunaute({ c, taille = "md" }: { c: CommunauteAgenda; taille?: "sm" | "md" }) {
  const logo = visuelLogoCommunaute(c);
  const classes = taille === "sm" ? "size-5 text-xs" : "size-7 text-xs";
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element -- logo local ou déjà réduit à l'envoi
    return <img src={logo} alt="" width={28} height={28} className={"shrink-0 rounded-full bg-white object-contain ring-1 ring-trait " + classes} />;
  }
  return (
    <span aria-hidden className={"grid shrink-0 place-items-center rounded-full bg-bloc font-titre font-extrabold text-white " + classes}>
      {initiales(c.nom)}
    </span>
  );
}

// Pastille de date de la frise : jour de la semaine, numéro, mois ; repère « Aujourd'hui » en jaune IFT.
function PastilleDate({ date, maintenant }: { date: Date; maintenant: number }) {
  const repere = repereAgenda(date, maintenant);
  const aujourdhui = repere === "Aujourd’hui";
  return (
    <div className="flex flex-col items-center gap-1.5 md:sticky md:top-4 md:self-start">
      <time
        dateTime={cleJour(date)}
        aria-label={jourLong(date)}
        className={"grid w-[4.25rem] justify-items-center rounded-2xl py-2 leading-none shadow-carte sm:w-20 " + (aujourdhui ? "bg-ift text-white" : "bg-surface text-encre")}
      >
        <span className={"text-xs font-bold tracking-[0.1em] uppercase " + (aujourdhui ? "text-white" : "text-lien")}>{JOURS_COURTS[date.getUTCDay()]}</span>
        <b className="mt-1 font-titre text-[2rem] font-extrabold sm:text-[2.4rem]">{date.getUTCDate()}</b>
        <span className={"mt-0.5 text-xs font-semibold uppercase " + (aujourdhui ? "text-white" : "text-encre-2")}>{moisCourt(date)}</span>
      </time>
      {repere && <span className="whitespace-nowrap rounded-full bg-soleil px-2 py-0.5 text-center text-xs font-extrabold tracking-[0.06em] text-black uppercase">{repere}</span>}
    </div>
  );
}

// Carte d'un événement dans la frise.
function CarteAgenda({ e, maintenant }: { e: EvenementAgenda; maintenant: number }) {
  const accent = accentCommunaute(e.communaute.couleurAccent);
  const enCours = e.debut.getTime() <= maintenant && e.fin.getTime() > maintenant;
  return (
    <Link
      href={"/evenements/" + e.slug}
      className="group relative grid grid-cols-[minmax(0,1fr)_auto] gap-4 overflow-hidden rounded-[20px] border border-trait bg-surface p-4 shadow-carte motion-safe:transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-haute sm:p-5"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: accent }} />
      <span className="min-w-0 pl-1.5">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="font-mono text-sm font-bold text-encre">
            {hhmm(e.debut)}<span className="text-encre-2"> – {hhmm(e.fin)}</span>
          </span>
          {enCours && <span className="rounded-full bg-succes px-2 py-0.5 text-xs font-bold text-white">En ce moment</span>}
          <span className="rounded-full bg-ift-doux px-2.5 py-0.5 text-xs font-bold text-lien">{e.format}</span>
        </span>
        <b className="mt-2 line-clamp-2 block font-titre text-xl leading-[1.05] font-extrabold uppercase group-hover:text-lien sm:text-2xl">{e.titre}</b>
        <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-encre-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-encre">
            <PastilleCommunaute c={e.communaute} />
            {e.communaute.nom}
          </span>
          <span aria-hidden className="hidden size-1 rounded-full bg-trait sm:block" />
          <span>{e.salle?.nom ?? "Institut français du Togo"}</span>
        </span>
        {e.themes && e.themes.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-1 max-sm:hidden">
            {e.themes.slice(0, 3).map((t) => (
              <span key={t} className="rounded-md border border-trait px-1.5 py-0.5 text-xs font-semibold text-encre-2">{t}</span>
            ))}
          </span>
        )}
        {e._count && e.capacite !== undefined && (
          <span className="mt-3 block border-t border-trait pt-2.5">
            <JaugePlaces capacite={e.capacite} inscrits={e._count.inscriptions} ferme={e.fin.getTime() < maintenant} />
          </span>
        )}
      </span>
      <span className="flex flex-col items-end justify-between gap-3">
        {e.affiche ? (
          // eslint-disable-next-line @next/next/no-img-element -- image distante déjà compressée, vignette décorative
          <img src={e.affiche} alt="" loading="lazy" decoding="async" className="aspect-[4/5] w-16 rounded-xl object-cover shadow-carte sm:w-20" />
        ) : <span />}
        <span aria-hidden className="grid size-10 place-items-center rounded-full bg-fond text-lien motion-safe:transition-colors group-hover:bg-laterite group-hover:text-white">
          <svg viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </span>
      </span>
    </Link>
  );
}

// Frise : un mois, puis ses jours ; la pastille de date reste visible pendant qu'on fait défiler la journée.
function Frise({ evenements, maintenant }: { evenements: EvenementAgenda[]; maintenant: number }) {
  const mois = new Map<string, Map<string, EvenementAgenda[]>>();
  for (const e of evenements) {
    const m = cleJour(e.debut).slice(0, 7);
    const jours = mois.get(m) ?? new Map<string, EvenementAgenda[]>();
    jours.set(cleJour(e.debut), [...(jours.get(cleJour(e.debut)) ?? []), e]);
    mois.set(m, jours);
  }
  return (
    <div className="grid gap-10">
      {[...mois.entries()].map(([m, jours]) => {
        const [a, mm] = m.split("-").map(Number);
        const total = [...jours.values()].reduce((n, l) => n + l.length, 0);
        return (
          <section key={m} aria-labelledby={"mois-" + m}>
            <div className="mb-5 flex items-baseline justify-between gap-3 border-b-2 border-trait pb-2">
              <h2 id={"mois-" + m} className="titre text-3xl sm:text-4xl">
                {NOMS_MOIS[mm - 1]} <em>{a}</em>
              </h2>
              <span className="etiquette">{total} rendez-vous</span>
            </div>
            <ol className="grid gap-6">
              {[...jours.entries()].map(([cle, liste]) => (
                <li key={cle} className="relative grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-6">
                  <PastilleDate date={liste[0].debut} maintenant={maintenant} />
                  <ul aria-label={jourLong(liste[0].debut)} className="grid gap-3">
                    {liste.map((e) => (
                      <li key={e.slug}><CarteAgenda e={e} maintenant={maintenant} /></li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

// Quand l'agenda est vide : les derniers temps forts réels des communautés, pour garder le lien avec le terrain.
function TempsForts({ maintenant }: { maintenant: number }) {
  const liste = tempsFortsTerrain().slice(0, 4);
  const lpt = IMAGES_TERRAIN.meetupLpt6;
  return (
    <section aria-labelledby="titre-temps-forts" className="mt-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titre-temps-forts" className="titre text-2xl sm:text-3xl">En attendant, sur le <em>terrain</em></h2>
        <span className="etiquette">Annoncés par les communautés</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <a href={lpt.source} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[1200/630] overflow-hidden rounded-[20px] bg-[#161519] shadow-carte">
          <Image src={lpt.src} alt={lpt.alt} fill sizes="(min-width: 1024px) 34rem, 100vw" className="object-cover motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-[1.03]" />
          <span className="absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white">Visuel : {lpt.credit} · voir sur Luma ↗</span>
        </a>
        <ul className="grid gap-2.5">
          {liste.map((t) => {
            const passe = new Date(t.date + "T23:59:59Z").getTime() < maintenant;
            return (
              <li key={t.titre}>
                <a href={t.source} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl border border-trait bg-surface p-3 hover:border-ift">
                  {/* eslint-disable-next-line @next/next/no-img-element -- logo local déjà réduit */}
                  <img src={t.communaute.logo} alt="" width={44} height={44} className="size-11 shrink-0 rounded-xl bg-white object-contain ring-1 ring-trait" />
                  <span className="min-w-0 flex-1">
                    <span className="etiquette">{t.dateLibelle} · {t.communaute.nom}</span>
                    <b className="block truncate font-titre text-lg leading-tight uppercase">{t.titre}</b>
                  </span>
                  <span className={"shrink-0 rounded-full px-2.5 py-1 text-xs font-bold " + (passe ? "bg-fond text-encre-2" : "bg-soleil text-black")}>{passe ? "Passé" : "À venir"}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// Événements à venir, en frise par jour (lecture en cache par heure ; l'heure courante est lue à chaque requête).
export async function ProchainsEvenements({ limite, vide, theme, filtres = false }: { limite: number; vide: string; theme?: string; filtres?: boolean }) {
  await io();
  const maintenant = maintenantMs();
  const heureCourante = new Date(maintenant);
  heureCourante.setUTCMinutes(0, 0, 0);
  const tous = (await evenementsAVenir(heureCourante.toISOString(), limite)).filter((e) => e.fin.getTime() >= maintenant);
  if (tous.length === 0) {
    return (
      <>
        <div className="flex flex-col gap-4 rounded-[20px] border border-dashed border-trait bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-ift-doux text-lien">
            <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]"><path d="M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18" /></svg>
          </span>
          <div>
            <p className="font-titre text-xl font-extrabold uppercase">Aucun événement à venir pour l&apos;instant</p>
            <p className="mt-1 max-w-2xl text-sm text-encre-2">{vide}</p>
          </div>
        </div>
        <TempsForts maintenant={maintenant} />
      </>
    );
  }
  const themes = [...new Set(tous.flatMap((e) => e.themes))].sort((a, b) => a.localeCompare(b, "fr"));
  const choisi = theme && themes.includes(theme) ? theme : undefined;
  const evenements = choisi ? tous.filter((e) => e.themes.includes(choisi)) : tous;
  const montrerFiltres = filtres && tous.length >= SEUIL_FILTRES && themes.length > 1;
  const communautes = new Set(tous.map((e) => e.communaute.nom)).size;
  return (
    <>
      <div className={"mb-6 flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-carte sm:mb-8 sm:flex sm:gap-4 sm:p-5 " + (montrerFiltres ? "flex" : "hidden")}>
        <p className="text-base text-encre-2 max-sm:hidden">
          <b className="font-titre text-2xl font-extrabold text-encre">{tous.length}</b> rendez-vous à venir, proposés par{" "}
          <b className="text-encre">{communautes} communauté{communautes > 1 ? "s" : ""}</b>
        </p>
        {montrerFiltres && (
          <nav aria-label="Filtrer par thème" className="-mx-1 overflow-x-auto px-1 pb-1">
            <ul className="flex w-max gap-1.5 sm:w-auto sm:flex-wrap">
              {[undefined, ...themes].map((t) => (
                <li key={t ?? "tous"} className="shrink-0">
                  <Link
                    href={t ? "/agenda?theme=" + encodeURIComponent(t) : "/agenda"}
                    aria-current={t === choisi ? "page" : undefined}
                    className={"inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold motion-safe:transition-colors " + (t === choisi ? "bg-bloc text-white" : "border border-trait bg-fond hover:border-ift hover:text-lien")}
                  >
                    {t ?? "Tous"}
                    {!t && <span className={"ml-1.5 rounded-full px-1.5 text-xs " + (choisi ? "bg-trait" : "bg-white/20")}>{tous.length}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      {evenements.length > 0 ? <Frise evenements={evenements} maintenant={maintenant} /> : <p className="text-encre-2">Aucun rendez-vous sur ce thème.</p>}
    </>
  );
}

// Vue calendrier du mois. Paramètre mois au format AAAA-MM ; par défaut, le mois en cours (Lomé = UTC).
export async function CalendrierMois({ mois }: { mois?: string }) {
  await io();
  const aujourdhui = new Date();
  const m = /^(\d{4})-(\d{2})$/.exec(mois ?? "");
  const annee = m ? Number(m[1]) : aujourdhui.getUTCFullYear();
  const indexMois = m ? Math.min(11, Math.max(0, Number(m[2]) - 1)) : aujourdhui.getUTCMonth();
  const evenements = await evenementsDuMois(annee, indexMois);
  const nbJours = new Date(Date.UTC(annee, indexMois + 1, 0)).getUTCDate();
  const decalage = (new Date(Date.UTC(annee, indexMois, 1)).getUTCDay() + 6) % 7; // lundi = 0
  const cases: (number | null)[] = [...Array(decalage).fill(null), ...Array.from({ length: nbJours }, (_, i) => i + 1)];
  while (cases.length % 7) cases.push(null);
  const precedent = indexMois === 0 ? cleMois(annee - 1, 11) : cleMois(annee, indexMois - 1);
  const suivant = indexMois === 11 ? cleMois(annee + 1, 0) : cleMois(annee, indexMois + 1);
  const moisCourant = aujourdhui.getUTCFullYear() === annee && aujourdhui.getUTCMonth() === indexMois;
  const estAujourdhui = (j: number) => moisCourant && aujourdhui.getUTCDate() === j;
  const maintenant = aujourdhui.getTime();
  const parJour = new Map<number, typeof evenements>();
  for (const e of evenements) parJour.set(e.debut.getUTCDate(), [...(parJour.get(e.debut.getUTCDate()) ?? []), e]);
  const bouton = "grid size-11 place-items-center rounded-full border border-trait bg-surface text-lg font-bold hover:border-ift hover:text-lien";

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="titre text-3xl sm:text-4xl">
            {NOMS_MOIS[indexMois]} <em>{annee}</em>
          </h2>
          <p className="etiquette mt-1">{evenements.length === 0 ? "Aucun rendez-vous" : evenements.length + " rendez-vous"}</p>
        </div>
        <nav aria-label="Changer de mois" className="flex items-center gap-2">
          <Link href={"/agenda?vue=mois&mois=" + precedent} className={bouton} aria-label="Mois précédent">←</Link>
          {!moisCourant && (
            <Link href="/agenda?vue=mois" className="inline-flex min-h-11 items-center rounded-full border border-trait bg-surface px-4 text-sm font-bold hover:border-ift hover:text-lien">Aujourd’hui</Link>
          )}
          <Link href={"/agenda?vue=mois&mois=" + suivant} className={bouton} aria-label="Mois suivant">→</Link>
        </nav>
      </div>

      {/* Grand écran : grille de 7 colonnes. */}
      <div className="hidden overflow-hidden rounded-[20px] border border-trait bg-surface shadow-carte md:block">
        <div className="grid grid-cols-7 bg-bloc text-white">
          {JOURS.map((j, i) => (
            <span key={j} className={"px-3 py-2.5 text-xs font-bold tracking-[0.1em] uppercase " + (i >= 5 ? "text-soleil" : "text-white/85")}>{j}</span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cases.map((j, i) => {
            const duJour = j ? parJour.get(j) ?? [] : [];
            const weekend = i % 7 >= 5;
            return (
              <div key={i} className={"min-h-28 border-t border-trait p-2 lg:min-h-32 " + (i % 7 ? "border-l " : "") + (!j ? "bg-fond/70" : weekend ? "bg-fond/40" : "")}>
                {j && (
                  <time
                    dateTime={cleMois(annee, indexMois) + "-" + String(j).padStart(2, "0")}
                    aria-current={estAujourdhui(j) ? "date" : undefined}
                    className={"grid size-7 place-items-center rounded-full font-mono text-xs font-bold " + (estAujourdhui(j) ? "bg-ift text-white ring-2 ring-soleil ring-offset-2 ring-offset-surface" : duJour.length ? "text-encre" : "text-encre-2")}
                  >
                    {j}
                  </time>
                )}
                {duJour.length > 0 && (
                  <ul className="mt-1.5 grid gap-1">
                    {duJour.slice(0, 3).map((e) => (
                      <li key={e.slug}>
                        <Link
                          href={"/evenements/" + e.slug}
                          title={e.titre + " · " + e.communaute.nom}
                          className="flex items-start gap-1.5 rounded-lg border-s-[3px] bg-ift-doux px-1.5 py-1 text-xs hover:bg-laterite hover:text-white"
                          style={{ borderColor: accentCommunaute(e.communaute.couleurAccent) }}
                        >
                          <PastilleCommunaute c={e.communaute} taille="sm" />
                          <span className="min-w-0">
                            <span className="block font-mono text-xs font-bold opacity-80">{hhmm(e.debut)}</span>
                            <span className="line-clamp-2 block leading-tight font-semibold">{e.titre}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                    {duJour.length > 3 && <li className="px-1 text-xs font-bold text-lien">+ {duJour.length - 3} autre{duJour.length - 3 > 1 ? "s" : ""}</li>}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Petit écran : les jours qui ont des événements, avec la même pastille de date que la frise. */}
      <ol className="grid gap-4 md:hidden">
        {evenements.length === 0 && <li className="rounded-[20px] border border-dashed border-trait bg-surface p-5 text-sm text-encre-2">Aucun événement ce mois-ci.</li>}
        {[...parJour.entries()].map(([j, liste]) => (
          <li key={j} className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3">
            <PastilleDate date={liste[0].debut} maintenant={maintenant} />
            <ul className="grid gap-2">
              {liste.map((e) => (
                <li key={e.slug}>
                  <Link href={"/evenements/" + e.slug} className="relative block overflow-hidden rounded-2xl border border-trait bg-surface p-3 pl-4 shadow-carte">
                    <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: accentCommunaute(e.communaute.couleurAccent) }} />
                    <span className="font-mono text-xs font-bold">{hhmm(e.debut)} – {hhmm(e.fin)} · <span className="text-lien">{e.format}</span></span>
                    <b className="mt-1 block font-titre text-lg leading-tight uppercase">{e.titre}</b>
                    <span className="mt-1.5 flex items-center gap-1.5 text-sm text-encre-2"><PastilleCommunaute c={e.communaute} taille="sm" />{e.communaute.nom}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {evenements.length === 0 && <p className="mt-4 hidden text-sm text-encre-2 md:block">Aucun événement ce mois-ci.</p>}
    </div>
  );
}
