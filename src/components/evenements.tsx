import Link from "next/link";
import { heure, jourDuMois, jourLong, moisCourt } from "@/lib/evenements";
import { etatPlaces, repereAgenda } from "@/lib/agenda-regles";
import { accentCommunaute } from "@/lib/identite-communaute";

type EvenementCarte = {
  slug: string;
  titre: string;
  format: string;
  debut: Date;
  fin: Date;
  capacite: number;
  affiche?: string | null;
  themes?: string[];
  salle: { nom: string } | null;
  communaute: { nom: string; couleurAccent?: string | null };
  _count?: { inscriptions: number };
};

// État des places, toujours écrit en mots (jamais porté par la seule couleur de la jauge).
export function libellePlaces(capacite: number, inscrits: number, ferme = false) {
  if (ferme) return "Inscriptions fermées";
  const { restantes, valides } = etatPlaces(capacite, inscrits);
  if (!valides) return "Capacité non renseignée";
  if (restantes <= 0) return "Complet · liste d'attente";
  if (restantes <= 5) return `Plus que ${restantes} place${restantes > 1 ? "s" : ""}`;
  return `${restantes} places libres`;
}

// `grand` : sur la page d'un événement, les places libres sont l'information qui décide (titre 24 px).
export function JaugePlaces({ capacite, inscrits, ferme = false, grand = false }: { capacite: number; inscrits: number; ferme?: boolean; grand?: boolean }) {
  const { statut, compte, pourcentage, valides } = etatPlaces(capacite, inscrits);
  const ton = !ferme && statut === "complet" ? "text-alerte" : !ferme && statut === "limite" ? "text-lien" : grand ? "text-encre" : "text-encre-2";
  return (
    <span className="block">
      <span className={`block ${grand ? "font-titre text-2xl font-extrabold" : "text-sm font-bold"} ${ton}`}>{libellePlaces(capacite, inscrits, ferme)}</span>
      {valides && <span role="meter" aria-label="Places réservées" aria-valuemin={0} aria-valuemax={capacite} aria-valuenow={compte} aria-valuetext={`${compte} sur ${capacite}`}
        className="mt-1 block h-1.5 max-w-48 overflow-hidden rounded-full bg-trait">
        <span aria-hidden className="block h-full rounded-full bg-ift" style={{ width: `${pourcentage}%` }} />
      </span>}
    </span>
  );
}

// Ligne d'agenda (décision UX du 11/12) : heure, titre, organisateur, salle, places. ~80 px de haut,
// deux fois plus d'événements visibles par écran que les anciennes cartes. `avecDate` quand la liste
// n'est pas déjà rangée par jour (recherche, page communauté). L'affiche, quand il y en a une, en vignette à
// droite : décorative (le titre est déjà écrit), elle ne change pas la hauteur de la ligne.
export function LigneEvenement({ e, avecDate = false, ferme = false }: { e: EvenementCarte; avecDate?: boolean; ferme?: boolean }) {
  return (
    <Link
      href={`/evenements/${e.slug}`}
      className={`group grid ${e.affiche ? "grid-cols-[48px_minmax(0,1fr)_auto]" : "grid-cols-[48px_minmax(0,1fr)]"} items-start gap-3 rounded-2xl border-s-4 bg-surface px-3.5 py-3 shadow-carte hover:ring-2 hover:ring-laterite/40`}
      style={{ borderColor: accentCommunaute(e.communaute.couleurAccent) }}
    >
      <time dateTime={e.debut.toISOString()} className="pt-0.5 text-center">
        {avecDate ? (
          <>
            <b className="block font-titre text-2xl leading-none font-extrabold">{jourDuMois(e.debut)}</b>
            <span className="text-xs font-semibold uppercase text-encre-2">{moisCourt(e.debut)}</span>
          </>
        ) : (
          <b className="block font-mono text-sm font-bold">{heure(e.debut).replace(" h ", ":")}</b>
        )}
      </time>
      <span className="min-w-0">
        <b className="line-clamp-2 font-titre text-[17px] leading-tight font-bold uppercase group-hover:text-lien">{e.titre}</b>
        <span className="mt-0.5 block text-sm font-bold text-lien">{e.format}</span>
        <span className="block text-sm text-encre-2">
          {e.communaute.nom}
          {avecDate ? ` · ${heure(e.debut)}` : ""} · {e.salle?.nom ?? "IFT"}
        </span>
        {e._count && <span className="mt-1 block"><JaugePlaces capacite={e.capacite} inscrits={e._count.inscriptions} ferme={ferme} /></span>}
      </span>
      {e.affiche && (
        // eslint-disable-next-line @next/next/no-img-element -- image distante déjà compressée, vignette décorative
        <img src={e.affiche} alt="" loading="lazy" decoding="async" className="aspect-[4/5] w-12 rounded-lg object-cover shadow-carte sm:w-14" />
      )}
    </Link>
  );
}

const cleJour = (d: Date) => d.toISOString().slice(0, 10); // Lomé = UTC

function titreJour(jour: Date, maintenant: number) {
  const date = jourLong(jour).replace(/ \d{4}$/, "");
  const repere = repereAgenda(jour, maintenant);
  return { principal: repere ?? date, detail: repere ? date : null };
}

// Liste rangée par jour : l'en-tête du jour reste visible pendant qu'on fait défiler ses événements.
export function ListeParJour({ evenements, maintenant }: { evenements: EvenementCarte[]; maintenant: number }) {
  const jours = new Map<string, EvenementCarte[]>();
  for (const e of evenements) jours.set(cleJour(e.debut), [...(jours.get(cleJour(e.debut)) ?? []), e]);
  return (
    <div className="grid grid-cols-1 gap-4">
      {[...jours.entries()].map(([cle, liste]) => {
        const t = titreJour(liste[0].debut, maintenant);
        return (
          <section key={cle} aria-label={t.detail ? `${t.principal}, ${t.detail}` : t.principal}>
            <h2 className="sticky top-0 z-10 -mx-1 flex items-baseline gap-2 bg-fond/95 px-1 py-2 backdrop-blur">
              <span className="font-titre text-lg font-extrabold uppercase">{t.principal}</span>
              {t.detail && <span className="text-sm text-encre-2">{t.detail}</span>}
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {liste.map((e) => (
                <LigneEvenement key={e.slug} e={e} ferme={e.fin.getTime() < maintenant} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// Compatibilité : liste simple avec la date sur chaque ligne (page communauté, recherche).
export function ListeEvenements({ evenements }: { evenements: EvenementCarte[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {evenements.map((e) => (
        <LigneEvenement key={e.slug} e={e} avecDate />
      ))}
    </div>
  );
}

export const CarteEvenement = ({ e }: { e: EvenementCarte }) => <LigneEvenement e={e} avecDate />;
