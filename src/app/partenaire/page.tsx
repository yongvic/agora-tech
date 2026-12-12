import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace, EtatVide } from "@/components/espace";
import { Carte } from "@/components/ui";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { annuaireCommunautes, TYPES_SOUTIEN, type TypeSoutien } from "@/lib/partenaires";
import { exigerRole } from "@/lib/session";
import { retirerOpportunite } from "../opportunites/actions";
import { FormulaireOpportunite } from "../opportunites/formulaire";
import { FormulaireSoutien } from "./formulaires";

export const metadata: Metadata = { title: "Espace partenaire" };

const STATUT: Record<string, string> = { envoyee: "En attente", acceptee: "Acceptée", declinee: "Déclinée" };
const note = (n: number | null) => (n === null ? "n.d." : n.toFixed(1).replace(".", ","));

// S-01 Espace partenaire / sponsor.
export default function EspacePartenaire() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role } = await exigerRole("partenaire", "responsable", "admin_ift");
  const p = await db.partenaire.findUnique({ where: { userId: user.id }, select: { id: true, nom: true, statut: true } });
  if (!p || p.statut !== "valide") {
    return (
      <CoquilleEspace user={user} role={role} titre={<>Espace <em>partenaire</em></>}>
        <EtatVide etiquette="Pas encore de profil">
          Ce compte n&apos;a pas de profil partenaire validé. <Link href="/partenaire/devenir" className="font-bold text-laterite">Faire une demande</Link>
        </EtatVide>
      </CoquilleEspace>
    );
  }
  const maintenant = maintenantMs();
  const [annuaire, propositions, opportunites] = await Promise.all([
    annuaireCommunautes(maintenant),
    db.propositionSoutien.findMany({
      where: { partenaireId: p.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, type: true, statut: true, createdAt: true, communaute: { select: { nom: true, contactNom: true, contactEmail: true } } },
    }),
    db.opportunite.findMany({ where: { partenaireId: p.id, statut: "publiee" }, orderBy: { createdAt: "desc" }, select: { id: true, slug: true, titre: true } }),
  ]);

  return (
    <CoquilleEspace user={user} role={role} titre={<>Espace <em>partenaire</em></>} sousTitre={p.nom}>
      <Carte className="p-5">
        <h3 className="titre text-lg">Les communautés</h3>
        <p className="mt-1 text-sm text-encre-2">Chiffres sur les événements passés à l&apos;IFT. Aucune donnée personnelle de participant.</p>
        <ul className="mt-4 grid gap-3">
          {annuaire.map((c) => (
            <li key={c.id} className="rounded-xl border border-trait p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/communautes/${c.slug}`} className="font-bold">
                  {c.nom}
                </Link>
                {c.conventionnee && <span className="rounded-full bg-ift px-2.5 py-1 font-mono text-xs font-semibold text-white uppercase">Partenaire conventionné IFT</span>}
              </div>
              <p className="mt-1 font-mono text-xs text-encre-2">
                {c.evenements} événement{c.evenements > 1 ? "s" : ""} · {c.participants} participant{c.participants > 1 ? "s uniques" : " unique"} · note {note(c.note)} ({c.avis} avis) · {c.themes.join(", ")}
              </p>
            </li>
          ))}
        </ul>
      </Carte>

      <Carte className="p-5">
        <h3 className="titre mb-4 text-lg">Proposer un soutien</h3>
        <FormulaireSoutien communautes={annuaire.map((c) => ({ id: c.id, nom: c.nom }))} types={Object.entries(TYPES_SOUTIEN)} />
      </Carte>

      <Carte className="p-5">
        <h3 className="titre text-lg">Mes propositions</h3>
        {propositions.length === 0 ? (
          <p className="mt-2 text-sm text-encre-2">Aucune pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 grid gap-2 text-sm">
            {propositions.map((x) => (
              <li key={x.id} className="border-t border-trait pt-2">
                <b>{x.communaute.nom}</b> · {TYPES_SOUTIEN[x.type as TypeSoutien] ?? x.type} · <span className="font-mono text-xs">{STATUT[x.statut]}</span>
                {x.statut === "acceptee" && (
                  <span className="block text-encre-2">
                    Contact : {x.communaute.contactNom}, {x.communaute.contactEmail}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Carte>

      <Carte className="p-5">
        <h3 className="titre mb-4 text-lg">Publier une opportunité</h3>
        <FormulaireOpportunite themes={THEMES} communautes={await db.communaute.findMany({ where: { statut: "validee" }, orderBy: { nom: "asc" }, select: { id: true, nom: true } })} />
        {opportunites.length > 0 && (
          <ul className="mt-5 grid gap-2 text-sm">
            {opportunites.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 border-t border-trait pt-2">
                <Link href={`/opportunites/${o.slug}`}>{o.titre}</Link>
                <form action={retirerOpportunite}>
                  <input type="hidden" name="id" value={o.id} />
                  <button type="submit" className="text-xs font-bold text-danger">
                    Retirer
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Carte>
    </CoquilleEspace>
  );
}
