import { io } from "next/cache";
import Link from "next/link";
import { NoteEvenement, RangeeEtoiles } from "@/components/etoiles";
import { avisMisEnAvant, evenementsPasses, type EvenementPasse } from "@/lib/archives";
import { lirePage, lireTri, paginer, trier, TRIS } from "@/lib/archives-regles";
import { jourDuMois, maintenantMs, moisCourt } from "@/lib/evenements";
import { accentCommunaute } from "@/lib/identite-communaute";

type Params = Record<string, string | string[] | undefined>;
type Filtres = { annee?: string; communaute?: string; theme?: string; tri: string; page?: number };

const texte = (v: string | string[] | undefined) => (typeof v === "string" && v.length <= 80 ? v : undefined);

// Adresse de la vue « Passés » avec ses filtres (les valeurs par défaut ne sont pas écrites).
function lien(f: Filtres) {
  const p = new URLSearchParams({ vue: "passes" });
  if (f.annee) p.set("annee", f.annee);
  if (f.communaute) p.set("communaute", f.communaute);
  if (f.theme) p.set("theme", f.theme);
  if (f.tri !== "recents") p.set("tri", f.tri);
  if (f.page && f.page > 1) p.set("page", String(f.page));
  return `/agenda?${p.toString()}`;
}

const PASTILLES = [
  ["compteRendu", "Compte rendu"],
  ["photos", "Photos"],
  ["replay", "Replay"],
  ["slides", "Slides"],
] as const;

function CartePassee({ e }: { e: EvenementPasse }) {
  const contenus = PASTILLES.filter(([cle]) => e.contenus[cle]);
  return (
    <Link
      href={`/evenements/${e.slug}`}
      className="group flex flex-col gap-3 rounded-2xl border-s-4 bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40"
      style={{ borderColor: accentCommunaute(e.communaute.couleurAccent) }}
    >
      <span className={`grid items-start gap-3 ${e.affiche ? "grid-cols-[48px_minmax(0,1fr)_auto]" : "grid-cols-[48px_minmax(0,1fr)]"}`}>
        <time dateTime={e.debut.toISOString()} className="pt-0.5 text-center">
          <b className="block font-titre text-2xl leading-none font-extrabold">{jourDuMois(e.debut)}</b>
          <span className="block text-xs font-semibold uppercase text-encre-2">{moisCourt(e.debut)}</span>
          <span className="block font-mono text-xs text-encre-2">{e.debut.getUTCFullYear()}</span>
        </time>
        <span className="min-w-0">
          <b className="line-clamp-2 font-titre text-[17px] leading-tight font-bold uppercase group-hover:text-lien">{e.titre}</b>
          <span className="mt-0.5 block text-sm font-bold text-lien">{e.format}</span>
          <span className="block text-sm text-encre-2">
            {e.communaute.nom} · {e.salle?.nom ?? "IFT"}
          </span>
        </span>
        {e.affiche && (
          // eslint-disable-next-line @next/next/no-img-element -- image distante déjà compressée, vignette décorative
          <img src={e.affiche} alt="" loading="lazy" decoding="async" className="aspect-[4/5] w-12 rounded-lg object-cover shadow-carte sm:w-14" />
        )}
      </span>
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-trait pt-3">
        <NoteEvenement note={e.note} />
        {e.presents > 0 && (
          <span className="text-sm text-encre-2">
            {e.presents} présent{e.presents > 1 ? "s" : ""}
          </span>
        )}
      </span>
      {contenus.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {contenus.map(([cle, libelle]) => (
            <span key={cle} className="rounded-full bg-ift-doux px-2.5 py-0.5 text-xs font-bold text-lien">
              {libelle}
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}

function Choix({ nom, libelle, valeur, options }: { nom: string; libelle: string; valeur?: string; options: [string, string][] }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-semibold">
      {libelle}
      <select name={nom} defaultValue={valeur ?? ""} className="min-h-11 w-full min-w-0 rounded-xl border-[1.5px] border-trait bg-fond px-3 font-normal">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

// Vue « Passés » de l'agenda (19/12) : tous les événements terminés, avec leurs notes et leurs contenus.
// Filtres en simple formulaire GET : ils marchent sans JavaScript et l'adresse se partage.
export async function EvenementsPasses({ sp }: { sp: Params }) {
  await io();
  // Requête arrondie à l'heure suivante (le cache reste utile), puis seuls les événements déjà terminés :
  // un événement quitte l'agenda à venir à sa fin exacte et doit apparaître ici au même moment.
  const maintenant = maintenantMs();
  const heureSuivante = new Date(maintenant);
  heureSuivante.setUTCMinutes(60, 0, 0);
  const tous = (await evenementsPasses(heureSuivante.toISOString())).filter((e) => e.fin.getTime() < maintenant);

  const annees = [...new Set(tous.map((e) => String(e.debut.getUTCFullYear())))];
  const communautes = [...new Map(tous.map((e) => [e.communaute.slug, e.communaute.nom])).entries()].sort((a, b) => a[1].localeCompare(b[1], "fr"));
  const themes = [...new Set(tous.flatMap((e) => e.themes))].sort((a, b) => a.localeCompare(b, "fr"));

  const f: Filtres = {
    annee: annees.find((a) => a === texte(sp.annee)),
    communaute: communautes.find(([s]) => s === texte(sp.communaute))?.[0],
    theme: themes.find((t) => t === texte(sp.theme)),
    tri: lireTri(sp.tri),
  };
  const filtres = tous.filter(
    (e) =>
      (!f.annee || String(e.debut.getUTCFullYear()) === f.annee) &&
      (!f.communaute || e.communaute.slug === f.communaute) &&
      (!f.theme || e.themes.includes(f.theme)),
  );
  const { items, page, pages } = paginer(trier(filtres, lireTri(sp.tri)), lirePage(sp.page));
  const avis = page === 1 ? await avisMisEnAvant(filtres.map((e) => e.id)) : [];
  const nbAvis = filtres.reduce((n, e) => n + e.note.nb, 0);
  const presents = filtres.reduce((n, e) => n + e.presents, 0);
  const filtre = Boolean(f.annee || f.communaute || f.theme);

  if (tous.length === 0) {
    return <p className="rounded-[20px] border border-dashed border-trait bg-surface p-6 text-encre-2">Aucun événement passé pour l&apos;instant.</p>;
  }

  return (
    <div className="grid gap-8">
      <div className="flex flex-col gap-4 rounded-[20px] bg-surface p-4 shadow-carte sm:p-5">
        <p className="text-sm text-encre-2">
          <b className="font-titre text-2xl font-extrabold text-encre">{filtres.length}</b> événement{filtres.length > 1 ? "s" : ""} passé
          {filtres.length > 1 ? "s" : ""}
          {presents > 0 && (
            <>
              , <b className="text-encre">{presents} présences</b>
            </>
          )}
          , <b className="text-encre">{nbAvis} avis vérifiés</b>. Seules les personnes présentes peuvent noter ; la moyenne s&apos;affiche à partir de 3 avis.
        </p>
        <form action="/agenda" method="get" className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end">
          <input type="hidden" name="vue" value="passes" />
          <Choix nom="annee" libelle="Année" valeur={f.annee} options={[["", "Toutes"], ...annees.map((a): [string, string] => [a, a])]} />
          <Choix nom="communaute" libelle="Communauté" valeur={f.communaute} options={[["", "Toutes"], ...communautes]} />
          <Choix nom="theme" libelle="Thème" valeur={f.theme} options={[["", "Tous"], ...themes.map((t): [string, string] => [t, t])]} />
          <Choix nom="tri" libelle="Trier par" valeur={f.tri} options={Object.entries(TRIS)} />
          <div className="col-span-2 flex items-center gap-3 lg:col-span-1">
            <button type="submit" className="min-h-11 rounded-full bg-bloc px-5 text-sm font-bold text-sur-bloc">
              Afficher
            </button>
            {filtre && (
              <Link href={lien({ tri: f.tri })} className="text-sm font-bold text-lien underline-offset-4 hover:underline">
                Effacer
              </Link>
            )}
          </div>
        </form>
      </div>

      {avis.length > 0 && (
        <section aria-labelledby="titre-avis">
          <h2 id="titre-avis" className="titre text-2xl">
            Ce que les participants en disent
          </h2>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {avis.map((a) => (
              <figure key={a.id} className="flex flex-col gap-2 rounded-2xl bg-surface p-4 shadow-carte">
                <span className="flex items-center gap-2 text-sm">
                  <span className="sr-only">Note {a.note} sur 5</span>
                  <RangeeEtoiles valeur={a.note} />
                </span>
                <blockquote className="text-sm leading-relaxed">« {a.commentaire?.trim()} »</blockquote>
                <figcaption className="mt-auto text-xs text-encre-2">
                  {a.auteur}, à{" "}
                  <Link href={`/evenements/${a.evenement.slug}`} className="font-bold text-lien underline-offset-4 hover:underline">
                    {a.evenement.titre}
                  </Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Liste des événements passés">
        {items.length === 0 ? (
          <p className="text-encre-2">Aucun événement passé avec ces filtres.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((e) => (
              <CartePassee key={e.slug} e={e} />
            ))}
          </div>
        )}
      </section>

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm font-bold">
          {page > 1 ? (
            <Link href={lien({ ...f, page: page - 1 })} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait px-4 hover:text-lien">
              ← Page précédente
            </Link>
          ) : (
            <span />
          )}
          <span className="text-encre-2">
            Page {page} sur {pages}
          </span>
          {page < pages ? (
            <Link href={lien({ ...f, page: page + 1 })} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait px-4 hover:text-lien">
              Page suivante →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
