import Link from "next/link";
import { Carte } from "@/components/ui";
import { joursAvant, TYPES_OPPORTUNITE, type TypeOpportunite } from "@/lib/opportunites";

const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Opportunite = {
  slug: string;
  titre: string;
  type: string;
  description: string;
  themes: string[];
  situations?: string[];
  communautesCiblees?: string[];
  dateLimite: Date | null;
  partenaire: { nom: string } | null;
};

const PUBLIC: Record<string, string> = { eleve: "élèves", etudiant: "étudiant·es", emploi: "personnes en emploi", recherche: "personnes en recherche d'emploi", entrepreneur: "entrepreneur·es" };

export function Echeance({ dateLimite, maintenant }: { dateLimite: Date | null; maintenant: number }) {
  if (!dateLimite) return <span className="font-mono text-xs text-encre-2">Sans date limite</span>;
  const j = joursAvant(dateLimite, maintenant);
  return (
    <span className={`font-mono text-xs ${j <= 7 ? "font-bold text-laterite" : "text-encre-2"}`}>
      Jusqu&apos;au {jour.format(dateLimite)}
      {j === 0 ? " · dernier jour" : j <= 7 ? ` · J-${j}` : ""}
    </span>
  );
}

export function CarteOpportunite({ o, maintenant }: { o: Opportunite; maintenant: number }) {
  return (
    <Carte className="flex flex-col p-5">
      <span className="etiquette">{TYPES_OPPORTUNITE[o.type as TypeOpportunite] ?? o.type}</span>
      <Link href={`/opportunites/${o.slug}`} className="mt-1.5 font-titre text-2xl leading-tight font-extrabold uppercase">
        {o.titre}
      </Link>
      <p className="mt-2 line-clamp-3 text-sm text-encre-2">{o.description}</p>
      {(o.situations?.length ?? 0) > 0 && (
        <p className="mt-2 text-xs font-semibold">Pour : {o.situations!.map((s) => PUBLIC[s] ?? s).join(", ")}</p>
      )}
      {(o.communautesCiblees?.length ?? 0) > 0 && <p className="mt-1 text-xs font-semibold">Réservée à certaines communautés</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <Echeance dateLimite={o.dateLimite} maintenant={maintenant} />
        <span className="text-xs text-encre-2">{o.partenaire ? `Par ${o.partenaire.nom}` : "Par l'IFT"}</span>
      </div>
    </Carte>
  );
}
