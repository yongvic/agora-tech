import type { StatutDemande } from "@/generated/prisma/client";

export const LIBELLE_DEMANDE: Record<StatutDemande, string> = {
  en_attente: "En examen",
  validee: "Validée",
  refusee: "Refusée",
  contre_proposition: "Autre créneau proposé",
  annulee: "Annulée",
};

const STYLE_DEMANDE: Record<StatutDemande, string> = {
  en_attente: "bg-alerte-doux",
  validee: "bg-ift text-white",
  refusee: "bg-danger-doux",
  contre_proposition: "bg-laterite-doux",
  annulee: "bg-trait",
};

export function BadgeDemande({ statut }: { statut: StatutDemande }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 font-mono text-xs font-semibold uppercase ${STYLE_DEMANDE[statut]}`}>
      {LIBELLE_DEMANDE[statut]}
    </span>
  );
}

// Étapes de la maquette R-03 : Envoyée, Examen, Validée, Publiée.
export function EtapesDemande({ statut }: { statut: StatutDemande }) {
  const atteinte = statut === "validee" ? 4 : statut === "en_attente" || statut === "contre_proposition" ? 2 : 1;
  const etapes = ["Envoyée", "Examen", "Validée", "Publiée"];
  return (
    <ol className="relative mt-5 grid grid-cols-4" aria-label="Avancement de la demande">
      <span aria-hidden className="absolute top-3.5 right-[12.5%] left-[12.5%] h-[3px] bg-trait" />
      <span
        aria-hidden
        className="absolute top-3.5 left-[12.5%] h-[3px] bg-laterite"
        style={{ width: `${((Math.min(atteinte, 4) - 1) / 3) * 75}%` }}
      />
      {etapes.map((e, i) => {
        const faite = i + 1 < atteinte || (statut === "validee" && i + 1 <= atteinte);
        const courante = i + 1 === atteinte && statut !== "validee";
        return (
          <li key={e} className="relative z-10 flex flex-col items-center gap-2 text-center font-mono text-xs font-semibold uppercase">
            <span aria-hidden
              className={`grid h-7 w-7 place-items-center rounded-full border-[3px] ${
                faite ? "border-laterite bg-laterite text-white" : courante ? "border-laterite bg-surface" : "border-trait bg-surface"
              }`}
            >
              {faite ? "✓" : courante ? <span className="h-2.5 w-2.5 rounded-full bg-laterite" /> : null}
            </span>
            <span className={faite || courante ? "" : "text-encre-2"}>{e}</span>
          </li>
        );
      })}
    </ol>
  );
}
