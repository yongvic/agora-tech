import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { BadgeDemande, LIBELLE_DEMANDE } from "@/components/demandes";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { conflitsSalle, jourCourt, numeroDemande, plage, maintenantMs } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import type { StatutDemande } from "@/generated/prisma/client";
import { validerGroupe } from "./actions";

export const metadata: Metadata = { title: "Demandes de salle · Admin" };

const ONGLETS: StatutDemande[] = ["en_attente", "contre_proposition", "validee", "refusee", "annulee"];

// A-02 Demandes de salle.
export default function PageDemandes({ searchParams }: PageProps<"/admin/demandes">) {
  return (
    <>
      <p className="etiquette">Salles</p>
      <h1 className="titre mt-1 text-3xl">
        Demandes de <em>salle</em>
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/demandes">, "searchParams">) {
  await exigerRole("admin_ift");
  const sp = await searchParams;
  const brut = sp.statut;
  const bilan = typeof sp.valides === "string" ? { valides: Number(sp.valides) || 0, restees: Number(sp.restees) || 0 } : null;
  const statut = ONGLETS.includes(brut as StatutDemande) ? (brut as StatutDemande) : "en_attente";
  const [compteurs, demandes] = await Promise.all([
    db.demandeSalle.groupBy({ by: ["statut"], _count: { _all: true } }),
    db.demandeSalle.findMany({
      where: { statut },
      orderBy: statut === "en_attente" ? { createdAt: "asc" } : { debut: "desc" },
      take: 100,
      include: { salle: { select: { nom: true } }, communaute: { select: { nom: true } } },
    }),
  ]);
  // Pour les demandes en attente : signaler celles dont le créneau est déjà pris.
  const enConflit = new Set<string>();
  if (statut === "en_attente") {
    const resultats = await Promise.all(demandes.map((d) => conflitsSalle(d.salleId, d.montageDebut ?? d.debut, d.fin, d.id)));
    demandes.forEach((d, i) => resultats[i].length > 0 && enConflit.add(d.id));
  }
  const compte = (s: StatutDemande) => compteurs.find((c) => c.statut === s)?._count._all ?? 0;
  const maintenant = maintenantMs();

  return (
    <>
      <nav aria-label="Filtrer par statut" className="mt-5 inline-flex flex-wrap gap-1 rounded-full bg-surface p-1 shadow-carte">
        {ONGLETS.map((o) => (
          <Link
            key={o}
            href={`/admin/demandes?statut=${o}`}
            aria-current={o === statut ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-3.5 font-mono text-[11px] font-semibold uppercase ${o === statut ? "bg-bloc text-sur-bloc" : "text-encre-2"}`}
          >
            {LIBELLE_DEMANDE[o]} · {compte(o)}
          </Link>
        ))}
      </nav>

      {bilan && (
        <p role="status" className="mt-5 rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          {bilan.valides} demande{bilan.valides > 1 ? "s" : ""} validée{bilan.valides > 1 ? "s" : ""} et publiée{bilan.valides > 1 ? "s" : ""}.
          {bilan.restees > 0 ? ` ${bilan.restees} laissée${bilan.restees > 1 ? "s" : ""} en attente (conflit apparu ou déjà traitée).` : ""}
        </p>
      )}
      <form action={validerGroupe} className="mt-5 grid gap-3">
        {demandes.length === 0 && (
          <Carte className="p-6">
            <p className="text-sm text-encre-2">Aucune demande dans cette liste.</p>
          </Carte>
        )}
        {demandes.map((d) => {
          const conflit = enConflit.has(d.id);
          const attente = Math.floor((maintenant - d.createdAt.getTime()) / 86_400_000);
          return (
            <Carte key={d.id} className="flex items-center gap-3 p-4">
              {statut === "en_attente" && (
                <input
                  type="checkbox"
                  name="ids"
                  value={d.id}
                  disabled={conflit}
                  aria-label={`Sélectionner ${numeroDemande(d.numero)}`}
                  className="h-5 w-5 shrink-0 accent-laterite"
                />
              )}
              <Link href={`/admin/demandes/${d.numero}`} className="grid min-w-0 flex-1 gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold">{numeroDemande(d.numero)}</span>
                  <BadgeDemande statut={d.statut} />
                  {conflit && <span className="rounded-full bg-danger-doux px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase">Conflit</span>}
                  {statut === "en_attente" && attente >= 1 && <span className="etiquette">en attente depuis {attente} j</span>}
                </span>
                <b className="truncate text-[15px]">{d.titre}</b>
                <span className="etiquette">
                  {d.communaute.nom} · {jourCourt(d.debut)} · {plage(d.debut, d.fin)} · {d.salle.nom}
                </span>
              </Link>
            </Carte>
          );
        })}
        {statut === "en_attente" && demandes.some((d) => !enConflit.has(d.id)) && (
          <button type="submit" className="min-h-11 justify-self-start rounded-full bg-bloc px-5 text-sm font-bold text-sur-bloc">
            Valider la sélection
          </button>
        )}
      </form>
    </>
  );
}
