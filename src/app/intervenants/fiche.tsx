import { Carte } from "@/components/ui";
import { initiales } from "@/lib/communautes";

const LIBELLES: Record<string, string> = { linkedin: "LinkedIn", github: "GitHub", site: "Site" };

export type Fiche = { nom: string; fonction: string | null; bio: string; sujets: string[]; liens: Record<string, string> };

// Fiche d'un intervenant, telle qu'elle apparaît publiquement (aussi montrée avant son accord).
export function FicheIntervenant({ i, titre = "h2" }: { i: Fiche; titre?: "h1" | "h2" }) {
  const Titre = titre;
  return (
    <Carte className="grid gap-4 p-6 sm:grid-cols-[72px_1fr]">
      <span aria-hidden className="grid h-[72px] w-[72px] place-items-center rounded-full bg-bloc font-titre text-2xl font-extrabold text-sur-bloc">
        {initiales(i.nom)}
      </span>
      <div className="min-w-0">
        <Titre className="titre text-2xl">{i.nom}</Titre>
        {i.fonction && <p className="mt-1 font-semibold text-encre-2">{i.fonction}</p>}
        <p className="mt-3 whitespace-pre-line leading-relaxed">{i.bio}</p>
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Sujets">
          {i.sujets.map((s) => (
            <li key={s} className="rounded-full bg-ift-doux px-3 py-1 text-sm font-semibold">
              {s}
            </li>
          ))}
        </ul>
        {Object.keys(i.liens).length > 0 && (
          <p className="mt-3 flex flex-wrap gap-x-4">
            {Object.entries(i.liens).map(([cle, url]) => (
              <a key={cle} href={url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center text-sm font-bold text-lien">
                {LIBELLES[cle] ?? cle} ↗
              </a>
            ))}
          </p>
        )}
      </div>
    </Carte>
  );
}
