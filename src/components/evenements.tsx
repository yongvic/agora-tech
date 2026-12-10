import Link from "next/link";
import { heure, jourDuMois, moisCourt } from "@/lib/evenements";

type EvenementCarte = {
  slug: string;
  titre: string;
  format: string;
  debut: Date;
  fin: Date;
  capacite: number;
  salle: { nom: string } | null;
  communaute: { nom: string };
  _count?: { inscriptions: number };
};

// Places restantes et compte à rebours (ajouts série 9).
export function libellePlaces(capacite: number, inscrits: number) {
  const restantes = capacite - inscrits;
  return restantes <= 0 ? "Complet · liste d'attente" : `${restantes} place${restantes > 1 ? "s" : ""}`;
}

export function CarteEvenement({ e }: { e: EvenementCarte }) {
  const inscrits = e._count?.inscriptions ?? 0;
  const remplissage = Math.min(100, Math.round((inscrits / e.capacite) * 100));
  return (
    <Link
      href={`/evenements/${e.slug}`}
      className="group grid grid-cols-[64px_1fr] gap-4 rounded-carte bg-surface p-4 shadow-carte transition-transform hover:-translate-y-0.5"
    >
      <span className="border-r-[3px] border-laterite pr-3 text-center">
        <b className="block font-titre text-4xl leading-none font-extrabold">{jourDuMois(e.debut)}</b>
        <span className="font-mono text-[11px] font-semibold uppercase text-encre-2">{moisCourt(e.debut)}</span>
      </span>
      <span className="min-w-0">
        <span className="etiquette">{e.format}</span>
        <b className="mt-0.5 block font-titre text-lg leading-tight font-bold uppercase group-hover:text-lien">{e.titre}</b>
        <span className="mt-1 block text-sm text-encre-2">
          {e.communaute.nom} · {e.salle?.nom ?? "IFT"} · {heure(e.debut)}
        </span>
        <span className="mt-2 flex items-center gap-2 font-mono text-[11px] font-semibold">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-trait">
            <span className="block h-full rounded-full bg-laterite" style={{ width: `${remplissage}%` }} />
          </span>
          {libellePlaces(e.capacite, inscrits)}
        </span>
      </span>
    </Link>
  );
}

export function ListeEvenements({ evenements }: { evenements: EvenementCarte[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {evenements.map((e) => (
        <CarteEvenement key={e.slug} e={e} />
      ))}
    </div>
  );
}
