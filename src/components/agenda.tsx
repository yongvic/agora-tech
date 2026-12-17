import { io } from "next/cache";
import Link from "next/link";
import { ListeParJour } from "@/components/evenements";
import { evenementsAVenir, evenementsDuMois, heure, maintenantMs } from "@/lib/evenements";
import { repereAgenda } from "@/lib/agenda-regles";

// Au-delà de ce nombre d'événements à venir, les filtres par thème aident à trouver ; en dessous, ils encombrent.
const SEUIL_FILTRES = 8;

// Événements à venir, rangés par jour (lecture en cache par heure ; l'heure courante est lue à chaque requête).
export async function ProchainsEvenements({ limite, vide, theme, filtres = false }: { limite: number; vide: string; theme?: string; filtres?: boolean }) {
  await io();
  const maintenant = maintenantMs();
  const heureCourante = new Date(maintenant);
  heureCourante.setUTCMinutes(0, 0, 0);
  const tous = (await evenementsAVenir(heureCourante.toISOString(), limite)).filter(e => e.fin.getTime() >= maintenant);
  if (tous.length === 0) {
    return (
      <div className="rounded-carte bg-surface p-5 shadow-carte">
        <p className="font-semibold">Aucun événement à venir pour l&apos;instant</p>
        <p className="mt-1 text-sm text-encre-2">{vide}</p>
      </div>
    );
  }
  const themes = [...new Set(tous.flatMap((e) => e.themes))].sort();
  const choisi = theme && themes.includes(theme) ? theme : undefined;
  const evenements = choisi ? tous.filter((e) => e.themes.includes(choisi)) : tous;
  const montrerFiltres = filtres && tous.length >= SEUIL_FILTRES && themes.length > 1;
  return (
    <>
      {montrerFiltres && (
        <nav aria-label="Filtrer par thème" className="mb-4">
          <ul className="flex flex-wrap gap-1.5">
            {[undefined, ...themes].map((t) => (
              <li key={t ?? "tous"} className="shrink-0">
                <Link
                  href={t ? `/agenda?theme=${encodeURIComponent(t)}` : "/agenda"}
                  aria-current={t === choisi ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ${t === choisi ? "bg-laterite text-white" : "border-[1.5px] border-trait bg-surface"}`}
                >
                  {t ?? `Tous (${tous.length})`}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <ListeParJour evenements={evenements} maintenant={maintenant} />
    </>
  );
}

const NOMS_MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const cleMois = (a: number, m: number) => `${a}-${String(m + 1).padStart(2, "0")}`;

// Vue calendrier du mois (série 7). `mois` au format AAAA-MM ; par défaut, le mois en cours (Lomé = UTC).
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
  const estAujourdhui = (j: number) => aujourdhui.getUTCFullYear() === annee && aujourdhui.getUTCMonth() === indexMois && aujourdhui.getUTCDate() === j;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href={`/agenda?vue=mois&mois=${precedent}`} className="min-h-10 content-center rounded-full border-[1.5px] border-trait px-4 text-sm font-bold" aria-label="Mois précédent">
          ←
        </Link>
        <h2 className="titre text-2xl">
          {NOMS_MOIS[indexMois]} <em>{annee}</em>
        </h2>
        <Link href={`/agenda?vue=mois&mois=${suivant}`} className="min-h-10 content-center rounded-full border-[1.5px] border-trait px-4 text-sm font-bold" aria-label="Mois suivant">
          →
        </Link>
      </div>
      {/* Grand écran : grille de 7 colonnes. Petit écran : liste des jours qui ont des événements. */}
      <div className="hidden grid-cols-7 gap-1.5 md:grid">
        {JOURS.map((j) => (
          <span key={j} className="etiquette px-2 pb-1">
            {j}
          </span>
        ))}
        {cases.map((j, i) => {
          const duJour = j ? evenements.filter((e) => e.debut.getUTCDate() === j) : [];
          return (
            <div key={i} className={`min-h-24 rounded-xl p-2 ${j ? "bg-surface shadow-carte" : ""} ${j && estAujourdhui(j) ? "ring-2 ring-laterite" : ""}`}>
              {j && <time dateTime={`${cleMois(annee, indexMois)}-${String(j).padStart(2, "0")}`} aria-current={estAujourdhui(j) ? "date" : undefined} className="font-mono text-xs text-encre-2">{j}{estAujourdhui(j) && <span className="block font-bold text-lien">Aujourd’hui</span>}</time>}
              <ul className="mt-1 grid gap-1">
                {duJour.map((e) => (
                  <li key={e.slug}>
                    <Link href={`/evenements/${e.slug}`} title={`${e.titre} · ${e.communaute.nom}`} className="block truncate rounded-md bg-laterite-doux px-1.5 py-1 text-xs font-semibold hover:bg-laterite hover:text-white">
                      <span className="block">{heure(e.debut)} · {e.format}</span>{e.titre}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <ul className="grid gap-2 md:hidden">
        {evenements.length === 0 && <li className="text-sm text-encre-2">Aucun événement ce mois-ci.</li>}
        {evenements.map((e) => (
          <li key={e.slug}>
            <Link href={`/evenements/${e.slug}`} className="flex gap-3 rounded-xl bg-surface p-3 shadow-carte">
              <b className="w-10 shrink-0 font-titre text-2xl">{e.debut.getUTCDate()}</b>
              <span className="text-sm">
                <b className="block">{e.titre}</b>
                <span className="text-encre-2">
                  {repereAgenda(e.debut, aujourdhui.getTime()) && `${repereAgenda(e.debut, aujourdhui.getTime())} · `}{heure(e.debut)} · {e.format} · {e.communaute.nom}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {evenements.length === 0 && <p className="mt-4 hidden text-sm text-encre-2 md:block">Aucun événement ce mois-ci.</p>}
    </div>
  );
}
