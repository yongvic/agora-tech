import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { jourCourt } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { lierEvenement, renvoyerAccord, supprimerIntervenant } from "./actions";
import { FormulaireIntervenant } from "./formulaire";
import { BoutonAttente } from "@/components/bouton-attente";

export const metadata: Metadata = { title: "Intervenants" };

const STATUT = {
  en_attente: ["En attente de son accord", "bg-alerte-doux"],
  public: ["Publiée", "bg-ift-doux"],
  refuse: ["Refusée par la personne", "bg-trait"],
  retire: ["Retirée par la personne", "bg-trait"],
} as const;

export default function PageIntervenantsCommunaute() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const admin = role === "admin_ift";
  const gerees = admin ? {} : { responsables: { some: { userId: user.id } } };
  const [communautes, intervenants, evenements] = await Promise.all([
    db.communaute.findMany({ where: { statut: "validee", ...gerees }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    db.intervenant.findMany({
      where: admin ? {} : { communaute: gerees },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        nom: true,
        fonction: true,
        statut: true,
        consentementLe: true,
        communaute: { select: { nom: true } },
        evenements: { select: { evenement: { select: { id: true, titre: true, debut: true } } }, orderBy: { evenement: { debut: "desc" } } },
      },
    }),
    db.evenement.findMany({
      where: { statut: "publie", communaute: { ...gerees, statut: { in: ["validee", "suspendue"] } } },
      orderBy: { debut: "desc" },
      take: 60,
      select: { id: true, titre: true, debut: true },
    }),
  ]);

  return (
    <CoquilleEspace user={user} role={role} titre={<>Les <em>intervenants</em></>} sousTitre="Une fiche n'est publiée qu'avec l'accord de la personne, qui peut la retirer à tout moment.">
      <Carte className="p-5">
        <h2 className="titre text-xl">
          Inviter un <em>intervenant</em>
        </h2>
        <p className="mt-1 text-sm text-encre-2">
          La personne reçoit un email avec sa fiche et choisit de l&apos;accepter ou non. Son adresse email n&apos;est jamais affichée.
        </p>
        <div className="mt-4">
          <FormulaireIntervenant communautes={communautes} admin={admin} />
        </div>
      </Carte>

      {intervenants.length > 0 && (
        <section aria-labelledby="titre-fiches" className="grid gap-3">
          <h2 id="titre-fiches" className="titre mt-2 text-xl">
            Fiches ({intervenants.length})
          </h2>
          {intervenants.map((i) => {
            const [libelle, couleur] = STATUT[i.statut];
            const lies = new Set(i.evenements.map((e) => e.evenement.id));
            return (
              <Carte key={i.id} className="grid gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="min-w-0">
                    <b className="block">{i.statut === "public" ? <Link href={`/intervenants/${i.slug}`} className="text-lien">{i.nom}</Link> : i.nom}</b>
                    <span className="block text-sm text-encre-2">
                      {i.fonction ?? ""}
                      {admin && i.communaute ? ` · ${i.communaute.nom}` : ""}
                    </span>
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${couleur}`}>
                    {libelle}
                    {i.consentementLe ? ` le ${jourCourt(i.consentementLe)}` : ""}
                  </span>
                </div>
                {i.evenements.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {i.evenements.map(({ evenement: e }) => (
                      <li key={e.id}>
                        <form action={lierEvenement} className="inline-flex items-center gap-1 rounded-full bg-ift-doux py-1 pr-1 pl-3 text-xs font-semibold">
                          <input type="hidden" name="id" value={i.id} />
                          <input type="hidden" name="evenementId" value={e.id} />
                          {jourCourt(e.debut)} · {e.titre}
                          <button name="retirer" value="oui" aria-label={`Retirer ${i.nom} de ${e.titre}`} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white">
                            ×
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-end gap-2">
                  {evenements.some((e) => !lies.has(e.id)) && (
                    <form action={lierEvenement} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={i.id} />
                      <label className="grid gap-1">
                        <span className="libelle">Intervient à</span>
                        <select name="evenementId" className="min-h-11 max-w-[16rem] rounded-xl border-[1.5px] border-trait bg-surface px-2.5 text-sm">
                          {evenements
                            .filter((e) => !lies.has(e.id))
                            .map((e) => (
                              <option key={e.id} value={e.id}>
                                {jourCourt(e.debut)} · {e.titre}
                              </option>
                            ))}
                        </select>
                      </label>
                      <button className="bouton-secondaire min-h-11 rounded-full px-4 text-sm font-bold">Associer</button>
                    </form>
                  )}
                  {i.statut === "en_attente" && (
                    <form action={renvoyerAccord}>
                      <input type="hidden" name="id" value={i.id} />
                      <BoutonAttente enCours="Envoi…" className="min-h-11 px-2 text-sm font-bold text-lien">Renvoyer la demande</BoutonAttente>
                    </form>
                  )}
                  {(i.statut === "en_attente" || i.statut === "public") && (
                    <details className="ml-auto">
                      <summary className="inline-flex min-h-11 cursor-pointer items-center px-2 text-sm font-bold text-danger">Supprimer la fiche</summary>
                      <form action={supprimerIntervenant} className="mt-2">
                        <input type="hidden" name="id" value={i.id} />
                        <BoutonAttente enCours="Suppression…" className="min-h-11 rounded-full bg-danger px-4 text-sm font-bold text-white">Oui, supprimer la fiche</BoutonAttente>
                      </form>
                    </details>
                  )}
                </div>
              </Carte>
            );
          })}
        </section>
      )}
    </CoquilleEspace>
  );
}
