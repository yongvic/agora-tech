import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeDemande } from "@/components/demandes";
import { EtatVide } from "@/components/espace";
import { heure, jourCourt, momentRelatif, numeroDemande } from "@/lib/evenements";
import type { DemandeEspace, EvenementEspace } from "./donnees";

// Morceaux d'interface partagés par les pages de « Ma communauté ».

// Carte d'action : le texte, puis l'action (sous le texte sur téléphone, à droite sur ordinateur).
export const lienAction = "flex min-h-16 flex-col items-start gap-3 rounded-carte p-4 shadow-carte sm:flex-row sm:items-center sm:justify-between";

export function AucuneCommunaute() {
  return (
    <EtatVide etiquette="Aucune communauté rattachée à ton compte">
      Si tu es le contact d&apos;une communauté validée, confirme l&apos;adresse email de ton passeport (même email que la candidature) :
      le lien se fait alors tout seul. Sinon, l&apos;IFT le confirme depuis son espace.
    </EtatVide>
  );
}

export function BoutonReserver() {
  return (
    <Link href="/communaute/demandes/nouvelle" className="inline-flex min-h-11 items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
      Réserver une salle
    </Link>
  );
}

// Filtres en pastilles : chacun est un lien (adresse partageable, retour arrière fiable).
export function Filtres({ label, filtres, actif }: { label: string; filtres: { cle: string; libelle: string; n?: number; href: string }[]; actif: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1.5">
      {filtres.map((f) => (
        <Link
          key={f.cle}
          href={f.href}
          aria-current={f.cle === actif ? "page" : undefined}
          scroll={false}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold ${f.cle === actif ? "bg-encre text-fond" : "border-[1.5px] border-trait bg-surface text-encre-2 hover:text-encre"}`}
        >
          {f.libelle}
          {f.n !== undefined && <span className="font-mono text-xs opacity-80">{f.n}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function CheckinProche({ e, maintenant, communaute }: { e: EvenementEspace; maintenant: number; communaute?: string }) {
  const enCours = e.debut.getTime() <= maintenant;
  return (
    <Link href={`/communaute/checkin/${e.slug}`} className={`${lienAction} bg-bloc text-sur-bloc`}>
      <span className="min-w-0">
        <span className="block text-base font-semibold text-sur-bloc/85">
          {enCours ? "En ce moment" : momentRelatif(e.debut, maintenant)}
          {communaute ? ` · ${communaute}` : ""}
        </span>
        <b className="block font-titre text-lg leading-tight font-bold uppercase">{e.titre}</b>
        <span className="text-sm text-sur-bloc/80">
          {e._count.inscriptions} inscrit{e._count.inscriptions > 1 ? "s" : ""} · {e.salle?.nom ?? "IFT"}
        </span>
      </span>
      <span className="inline-flex min-h-12 shrink-0 items-center rounded-full bg-laterite px-5 text-base font-bold text-white">Ouvrir le check-in</span>
    </Link>
  );
}

export function ContreProposition({ d }: { d: DemandeEspace }) {
  return (
    <Link href={`/communaute/demandes/${d.numero}`} className={`${lienAction} bg-laterite-doux`}>
      <span className="min-w-0">
        <span className="etiquette">L&apos;IFT propose un autre créneau</span>
        <b className="block truncate">{d.titre}</b>
        {d.contreDebut && <span className="text-sm text-encre-2">{jourCourt(d.contreDebut)} · {heure(d.contreDebut)}</span>}
      </span>
      <span className="shrink-0 text-sm font-bold text-lien">Répondre →</span>
    </Link>
  );
}

export function BilanAFaire({ e }: { e: EvenementEspace }) {
  return (
    <Link href={`/communaute/apres/${e.slug}`} className={`${lienAction} bg-surface`}>
      <span className="min-w-0">
        <span className="etiquette">Après l&apos;événement du {jourCourt(e.debut)}</span>
        <b className="block truncate">{e.titre}</b>
        <span className="text-sm text-encre-2">Bilan, compte rendu et photos</span>
      </span>
      <span className="shrink-0 text-sm font-bold text-lien">Faire le bilan →</span>
    </Link>
  );
}

export function CarteEvenement({ e, maintenant, detail = "gérer, écrire aux inscrits, annuler" }: { e: EvenementEspace; maintenant: number; detail?: ReactNode }) {
  return (
    <Link href={e.demande ? `/communaute/demandes/${e.demande.numero}` : `/evenements/${e.slug}`} className="grid gap-1 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
      <span className="flex items-center justify-between gap-2">
        <span className="etiquette">{momentRelatif(e.debut, maintenant)}</span>
        <span className="text-xs font-semibold text-encre-2">
          {e._count.inscriptions} / {e.capacite} inscrit{e._count.inscriptions > 1 ? "s" : ""}
        </span>
      </span>
      <b className="text-[15px] leading-tight">{e.titre}</b>
      <span className="text-sm text-encre-2">
        {e.salle?.nom ?? "IFT"}
        {detail ? <> · {detail}</> : null}
      </span>
    </Link>
  );
}

export function CarteDemande({ d, texte }: { d: DemandeEspace; texte?: string }) {
  return (
    <Link href={`/communaute/demandes/${d.numero}`} className="grid gap-1 rounded-carte border-[1.5px] border-dashed border-trait p-4 hover:border-laterite">
      <span className="flex items-center justify-between gap-2">
        <span className="etiquette">{jourCourt(d.debut)} · {d.salle.nom}</span>
        <BadgeDemande statut={d.statut} />
      </span>
      <b className="text-[15px] leading-tight">{d.titre}</b>
      <span className="text-sm text-encre-2">{texte ?? `Demande ${numeroDemande(d.numero)}`}</span>
    </Link>
  );
}

export function LigneDemande({ d }: { d: DemandeEspace }) {
  return (
    <Link href={`/communaute/demandes/${d.numero}`} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border-[1.5px] border-trait px-3 py-2 hover:border-laterite">
      <span className="min-w-0">
        <span className="etiquette block">{jourCourt(d.debut)} · {numeroDemande(d.numero)}</span>
        <span className="block truncate text-sm font-semibold">{d.titre}</span>
      </span>
      <BadgeDemande statut={d.statut} />
    </Link>
  );
}

export function Vide({ children }: { children: ReactNode }) {
  return <p className="rounded-carte bg-surface p-4 text-sm text-encre-2 shadow-carte">{children}</p>;
}
