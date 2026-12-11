import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { BadgeDemande } from "@/components/demandes";
import { Carte, Monogramme } from "@/components/ui";
import { db } from "@/lib/db";
import { initiales, THEMES } from "@/lib/communautes";
import { conflitsSalle, FORMATS, heure, jourLong, maintenantMs, numeroDemande, occupationJour, plage, versDateLocale } from "@/lib/evenements";
import { GestionEvenement } from "@/components/gestion-evenement";
import { exigerRole } from "@/lib/session";
import { AnnulationAdmin, Decisions } from "../decisions";

export const metadata: Metadata = { title: "Demande de salle · Admin" };

const H_DEBUT = 7;
const H_FIN = 23;
const position = (d: Date) => Math.min(100, Math.max(0, ((d.getUTCHours() + d.getUTCMinutes() / 60 - H_DEBUT) / (H_FIN - H_DEBUT)) * 100));

export default function DetailDemande({ params }: PageProps<"/admin/demandes/[numero]">) {
  return (
    <>
      <Link href="/admin/demandes" className="text-sm font-bold text-lien">← Toutes les demandes</Link>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu params={params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/admin/demandes/[numero]">, "params">) {
  await exigerRole("admin_ift");
  const numero = Number((await params).numero);
  if (!Number.isInteger(numero)) notFound();
  const d = await db.demandeSalle.findUnique({
    where: { numero },
    include: {
      salle: true,
      communaute: { select: { nom: true, slug: true, _count: { select: { evenements: true } } } },
      demandeur: { select: { name: true, email: true, telephone: true } },
      evenement: { select: { slug: true, id: true, titre: true, description: true, format: true, themes: true, capacite: true, affiche: true, debut: true, fin: true } },
    },
  });
  if (!d) notFound();
  const [conflits, salles] = await Promise.all([
    d.statut === "en_attente" ? conflitsSalle(d.salleId, d.montageDebut ?? d.debut, d.fin, d.id) : Promise.resolve([]),
    db.salle.findMany({ where: { active: true }, select: { id: true, nom: true }, orderBy: { nom: "asc" } }),
  ]);
  const occupation = await occupationJour(salles.map((s) => s.id), d.debut);

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
      <div className="grid gap-4">
        <Carte className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold">{numeroDemande(d.numero)}</span>
            <BadgeDemande statut={d.statut} />
          </div>
          <h1 className="titre mt-3 text-3xl">{d.titre}</h1>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Monogramme texte={initiales(d.communaute.nom)} />
              <div>
                <b className="block">{d.communaute.nom}</b>
                <span className="etiquette">{d.communaute._count.evenements} événement(s) à l&apos;IFT</span>
              </div>
            </div>
            <div>
              <b className="block">{d.salle.nom}</b>
              <span className="etiquette">{d.capacite} places demandées sur {d.salle.capacite}</span>
            </div>
            <div>
              <b className="block first-letter:uppercase">{jourLong(d.debut)}</b>
              <span className="etiquette">
                {plage(d.debut, d.fin)}
                {d.montageDebut ? ` · montage ${heure(d.montageDebut)}` : ""}
              </span>
            </div>
          </div>
        </Carte>

        <Carte className="p-5">
          <h2 className="titre text-lg">Demande</h2>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[120px_1fr]">
            <dt className="etiquette pt-0.5">Format</dt>
            <dd>{d.format} · {d.themes.join(", ")}</dd>
            <dt className="etiquette pt-0.5">Affiche</dt>
            <dd>
              {d.affiche ? (
                <a href={d.affiche} target="_blank" rel="noopener" className="inline-block" aria-label="Voir l'affiche en grand (nouvel onglet)">
                  {/* eslint-disable-next-line @next/next/no-img-element -- affiche déjà compressée à l'envoi */}
                  <img src={d.affiche} alt={`Affiche : ${d.titre}`} className="aspect-[4/5] w-28 rounded-xl border border-trait object-cover" />
                </a>
              ) : (
                <span className="text-encre-2">Pas d&apos;affiche : un visuel est généré.</span>
              )}
            </dd>
            <dt className="etiquette pt-0.5">Description</dt>
            <dd className="whitespace-pre-line">{d.description}</dd>
            <dt className="etiquette pt-0.5">Besoins</dt>
            <dd className="whitespace-pre-line">{d.besoins || "Aucun besoin particulier."}</dd>
            <dt className="etiquette pt-0.5">Demandeur</dt>
            <dd>
              {d.demandeur.name} · {d.demandeur.email}
              {d.demandeur.telephone ? <> · <span className="font-mono text-xs">{d.demandeur.telephone}</span></> : null}
            </dd>
            {d.motif && (
              <>
                <dt className="etiquette pt-0.5">Message</dt>
                <dd>{d.motif}</dd>
              </>
            )}
          </dl>
        </Carte>

        <Carte className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="titre text-lg">Planning du jour</h2>
            <span className="etiquette">{jourLong(d.debut)}</span>
          </div>
          <div className="mt-4 grid grid-cols-[100px_minmax(0,1fr)] items-center gap-x-2 gap-y-2.5 text-xs">
            <span />
            <div className="relative h-4 font-mono text-xs text-encre-2">
              {[8, 10, 12, 14, 16, 18, 20, 22].map((h) => (
                <span key={h} className="absolute -translate-x-1/2" style={{ left: `${((h - H_DEBUT) / (H_FIN - H_DEBUT)) * 100}%` }}>
                  {h}h
                </span>
              ))}
            </div>
            {salles.map((s) => (
              <div key={s.id} className="contents">
                <b className="truncate text-[12.5px]">{s.nom}</b>
                <div className="relative h-10 rounded-lg bg-fond">
                  {occupation
                    .filter((o) => o.salleId === s.id)
                    .map((o) => {
                      const debut = o.montageDebut ?? o.debut;
                      const estCelleCi = o.id === d.id;
                      const couleur =
                        o.statut === "validee" ? "bg-ift-doux border-ift" : estCelleCi ? "bg-laterite-doux border-laterite border-dashed" : "bg-alerte-doux border-alerte border-dashed";
                      return (
                        <div
                          key={o.id}
                          title={`${numeroDemande(o.numero)} · ${o.titre} · ${plage(o.debut, o.fin)}`}
                          className={`absolute top-1 bottom-1 overflow-hidden rounded-md border-[1.5px] border-l-4 px-1.5 leading-tight ${couleur}`}
                          style={{ left: `${position(debut)}%`, width: `${Math.max(2, position(o.fin) - position(debut))}%` }}
                        >
                          <span className="block truncate font-semibold">{o.titre}</span>
                          <span className="block truncate font-mono text-xs">{heure(o.debut)}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-3 flex flex-wrap gap-4 font-mono text-xs text-encre-2">
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-ift" />RÉSERVÉ</span>
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-laterite" />CETTE DEMANDE</span>
            <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-alerte" />AUTRE DEMANDE EN ATTENTE</span>
          </p>
          {d.statut === "en_attente" && (
            <p className={`mt-2 font-mono text-xs font-semibold ${conflits.length ? "text-danger" : "text-succes"}`}>
              {conflits.length ? `CONFLIT AVEC ${conflits.map((c) => numeroDemande(c.numero)).join(", ")}` : "AUCUN CONFLIT SUR CE CRÉNEAU"}
            </p>
          )}
        </Carte>
      </div>

      <Carte className="p-5 lg:sticky lg:top-6">
        {d.statut === "en_attente" ? (
          <Decisions id={d.id} debutDefaut={versDateLocale(d.debut)} finDefaut={versDateLocale(d.fin)} conflit={conflits.length > 0} />
        ) : d.statut === "validee" && d.evenement ? (
          <div className="grid gap-3">
            <p className="text-sm">Demande validée : l&apos;événement est publié.</p>
            <Link href={`/evenements/${d.evenement.slug}`} className="inline-flex min-h-11 items-center justify-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
              Voir l&apos;événement
            </Link>
            {d.evenement.debut.getTime() > maintenantMs() && (
              <GestionEvenement
                evenement={{ ...d.evenement, debut: versDateLocale(d.evenement.debut), fin: versDateLocale(d.evenement.fin) }}
                admin
                formats={FORMATS}
                themes={THEMES}
              />
            )}
            <AnnulationAdmin id={d.id} commence={d.debut.getTime() <= maintenantMs()} />
          </div>
        ) : d.statut === "contre_proposition" && d.contreDebut && d.contreFin ? (
          <p className="text-sm">
            Créneau proposé : <b>{jourLong(d.contreDebut)}, {plage(d.contreDebut, d.contreFin)}</b>. En attente de la réponse de la communauté.
          </p>
        ) : (
          <p className="text-sm text-encre-2">Demande {d.statut === "refusee" ? "refusée" : "annulée"} : aucune action possible.</p>
        )}
      </Carte>
    </div>
  );
}
