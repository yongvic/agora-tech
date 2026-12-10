import { LIBELLE_STATUT_CONVENTION, STYLE_STATUT_CONVENTION, type StatutAffiche } from "@/lib/conventions";

export function BadgeConvention({ statut }: { statut: StatutAffiche }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase ${STYLE_STATUT_CONVENTION[statut]}`}>
      {LIBELLE_STATUT_CONVENTION[statut]}
    </span>
  );
}
