import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte, Monogramme } from "@/components/ui";
import { db } from "@/lib/db";
import { initiales, RESEAUX, type Reseaux } from "@/lib/communautes";
import { exigerRole } from "@/lib/session";
import type { StatutCommunaute } from "@/generated/prisma/client";
import { confirmerRattachement } from "./actions";
import { FormulaireDecision } from "./decision";
import { jourCourt, heure } from "@/lib/evenements";

export const metadata: Metadata = { title: "Communautés · Admin" };

const ONGLETS: { statut: StatutCommunaute; libelle: string }[] = [
  { statut: "candidature", libelle: "Candidatures" },
  { statut: "validee", libelle: "Validées" },
  { statut: "refusee", libelle: "Refusées" },
  { statut: "suspendue", libelle: "Suspendues" },
];

const STYLE_STATUT: Record<StatutCommunaute, string> = {
  candidature: "bg-alerte-doux",
  validee: "bg-ift text-white",
  refusee: "bg-danger-doux",
  suspendue: "bg-trait",
};

const date = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

// Rattachement du responsable confirmé par l'admin (les emails ne sont pas vérifiés : un compte portant
// l'email du contact peut avoir été créé par quelqu'un d'autre, d'où la comparaison du téléphone).
function BlocRattachement({
  communauteId,
  contactTelephone,
  compte,
}: {
  communauteId: string;
  contactTelephone: string;
  compte?: { id: string; name: string; telephone: string | null };
}) {
  if (!compte) {
    return <>Aucun compte avec cet email : le contact doit créer son passeport, puis vous confirmerez ici.</>;
  }
  const memeTelephone = (compte.telephone ?? "").replace(/\s/g, "") === contactTelephone.replace(/\s/g, "");
  return (
    <div className="grid gap-2 rounded-xl bg-alerte-doux p-3">
      <p>
        Compte trouvé : <b>{compte.name}</b> · téléphone <span className="font-mono text-xs">{compte.telephone ?? "non renseigné"}</span>
        {memeTelephone ? " (identique à la candidature)" : " (DIFFÉRENT de la candidature : vérifiez avant de confirmer)"}
      </p>
      <form action={confirmerRattachement}>
        <input type="hidden" name="communauteId" value={communauteId} />
        <input type="hidden" name="userId" value={compte.id} />
        <button type="submit" className="min-h-10 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
          Confirmer : ce compte gère la communauté
        </button>
      </form>
    </div>
  );
}

// A-04 Candidatures et communautés (validation IFT, série 5).
export default function PageCommunautesAdmin({ searchParams }: PageProps<"/admin/communautes">) {
  return (
    <>
      <p className="etiquette">Écosystème</p>
      <h1 className="titre mt-1 text-3xl">
        Les <em>communautés</em>
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/communautes">, "searchParams">) {
  await exigerRole("admin_ift");
  const { statut: brut } = await searchParams;
  const statut = ONGLETS.some((o) => o.statut === brut) ? (brut as StatutCommunaute) : "candidature";

  const [compteurs, communautes] = await Promise.all([
    db.communaute.groupBy({ by: ["statut"], _count: { _all: true } }),
    db.communaute.findMany({
      where: { statut },
      orderBy: statut === "candidature" ? { candidatureLe: "asc" } : { nom: "asc" },
      include: { responsables: { include: { user: { select: { name: true, email: true } } } } },
    }),
  ]);
  const compte = (s: StatutCommunaute) => compteurs.find((c) => c.statut === s)?._count._all ?? 0;
  // Événements à venir des communautés validées : l'admin choisit lesquels annuler s'il suspend.
  const evenementsAVenir =
    statut === "validee"
      ? await db.evenement.findMany({
          where: { communauteId: { in: communautes.map((c) => c.id) }, statut: "publie", debut: { gt: new Date() } },
          orderBy: { debut: "asc" },
          select: { id: true, titre: true, debut: true, communauteId: true },
        })
      : [];
  const aVenir = new Map<string, typeof evenementsAVenir>();
  for (const e of evenementsAVenir) aVenir.set(e.communauteId, [...(aVenir.get(e.communauteId) ?? []), e]);
  // Comptes existants portant l'email d'un contact (pour le rattachement confirmé par l'admin).
  const comptesContacts = await db.user.findMany({
    where: { email: { in: communautes.filter((c) => c.responsables.length === 0).map((c) => c.contactEmail.toLowerCase()) } },
    select: { id: true, name: true, email: true, telephone: true, emailVerified: true },
  });

  return (
    <>
      <nav aria-label="Filtrer par statut" className="mt-5 inline-flex flex-wrap gap-1 rounded-full bg-surface p-1 shadow-carte">
        {ONGLETS.map((o) => (
          <Link
            key={o.statut}
            href={`/admin/communautes?statut=${o.statut}`}
            aria-current={o.statut === statut ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-3.5 font-mono text-[11px] font-semibold uppercase ${
              o.statut === statut ? "bg-bloc text-sur-bloc" : "text-encre-2"
            }`}
          >
            {o.libelle} · {compte(o.statut)}
          </Link>
        ))}
      </nav>

      <div className="mt-5 grid gap-4">
        {communautes.length === 0 && (
          <Carte className="p-6">
            <p className="text-sm text-encre-2">Aucune communauté dans cette liste.</p>
          </Carte>
        )}
        {communautes.map((c) => {
          const reseaux = (c.reseaux ?? {}) as Reseaux;
          return (
            <Carte key={c.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_280px]">
              <div className="min-w-0">
                <div className="flex items-start gap-3">
                  <Monogramme texte={initiales(c.nom)} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-titre text-xl font-bold uppercase">{c.nom}</h2>
                      <span className={`rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase ${STYLE_STATUT[c.statut]}`}>
                        {ONGLETS.find((o) => o.statut === c.statut)?.libelle.replace(/s$/, "")}
                      </span>
                    </div>
                    <p className="etiquette mt-1">
                      Candidature du {date.format(c.candidatureLe)} · {c.themes.join(" · ")}
                    </p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm">{c.description}</p>
                <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-[110px_1fr]">
                  <dt className="etiquette pt-0.5">Contact</dt>
                  <dd>
                    {c.contactNom} · {c.contactEmail} · <span className="font-mono text-xs">{c.contactTelephone}</span>
                  </dd>
                  <dt className="etiquette pt-0.5">Responsables</dt>
                  <dd>
                    {c.responsables.length > 0 ? (
                      c.responsables.map((r) => r.user.name).join(", ")
                    ) : c.statut !== "validee" ? (
                      "Aucun pour l'instant. Le rattachement se fait après validation."
                    ) : (
                      <BlocRattachement
                        communauteId={c.id}
                        contactTelephone={c.contactTelephone}
                        compte={comptesContacts.find((u) => u.email === c.contactEmail.toLowerCase())}
                      />
                    )}
                  </dd>
                  {(c.siteWeb || RESEAUX.some((r) => reseaux[r])) && (
                    <>
                      <dt className="etiquette pt-0.5">Liens</dt>
                      <dd className="flex flex-wrap gap-x-3">
                        {[["site", c.siteWeb] as const, ...RESEAUX.map((r) => [r, reseaux[r]] as const)]
                          .filter(([, url]) => url)
                          .map(([nom, url]) => (
                            <a key={nom} href={url!} target="_blank" rel="noopener noreferrer" className="font-semibold text-lien">
                              {nom}
                            </a>
                          ))}
                      </dd>
                    </>
                  )}
                  {c.motifRefus && (
                    <>
                      <dt className="etiquette pt-0.5">Motif du refus</dt>
                      <dd>{c.motifRefus}</dd>
                    </>
                  )}
                </dl>
              </div>

              <div className="grid content-start gap-2">
                {c.statut === "candidature" && (
                  <>
                    <FormulaireDecision>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="decision" value="valider" />
                      <button type="submit" className="min-h-11 w-full rounded-full bg-laterite px-4 text-sm font-bold text-white">
                        Valider et publier
                      </button>
                    </FormulaireDecision>
                    <details className="rounded-2xl border-[1.5px] border-trait px-3 py-2">
                      <summary className="cursor-pointer text-sm font-bold text-danger">Refuser avec motif</summary>
                      <FormulaireDecision className="mt-2 grid gap-2">
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="decision" value="refuser" />
                        <label htmlFor={`motif-${c.id}`} className="etiquette">
                          Motif (gardé dans la fiche)
                        </label>
                        <textarea id={`motif-${c.id}`} name="motif" required rows={3} maxLength={500} className="rounded-xl border-[1.5px] border-trait bg-surface p-2 text-sm" />
                        <button type="submit" className="min-h-10 rounded-full bg-danger px-4 text-sm font-bold text-white">
                          Confirmer le refus
                        </button>
                      </FormulaireDecision>
                    </details>
                  </>
                )}
                {c.statut === "validee" && (
                  <>
                    <Link href={`/communautes/${c.slug}`} className="inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] border-trait px-4 text-sm font-bold">
                      Voir la page publique
                    </Link>
                    <details className="rounded-2xl border-[1.5px] border-trait px-3 py-2">
                      <summary className="cursor-pointer text-sm font-bold text-danger">Suspendre</summary>
                      <FormulaireDecision className="mt-2 grid gap-2">
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="decision" value="suspendre" />
                        {(aVenir.get(c.id) ?? []).length === 0 ? (
                          <p className="text-xs text-encre-2">Aucun événement à venir.</p>
                        ) : (
                          <fieldset className="grid gap-1.5">
                            <legend className="etiquette mb-1">Événements à venir à annuler (les inscrits sont prévenus)</legend>
                            {(aVenir.get(c.id) ?? []).map((e) => (
                              <label key={e.id} className="flex min-h-11 items-center gap-2 text-sm">
                                <input type="checkbox" name="annuler" value={e.id} className="h-5 w-5 shrink-0 accent-danger" />
                                <span>
                                  {e.titre} <span className="font-mono text-xs text-encre-2">· {jourCourt(e.debut)} {heure(e.debut)}</span>
                                </span>
                              </label>
                            ))}
                            <p className="text-xs text-encre-2">Les événements non cochés restent publiés et ont lieu normalement.</p>
                          </fieldset>
                        )}
                        <button type="submit" className="min-h-11 rounded-full bg-danger px-4 text-sm font-bold text-white">
                          Confirmer la suspension
                        </button>
                      </FormulaireDecision>
                    </details>
                  </>
                )}
                {(c.statut === "suspendue" || c.statut === "refusee") && (
                  <FormulaireDecision>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="decision" value="reactiver" />
                    <button type="submit" className="min-h-11 w-full rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
                      {c.statut === "refusee" ? "Revenir sur le refus et valider" : "Réactiver"}
                    </button>
                  </FormulaireDecision>
                )}
              </div>
            </Carte>
          );
        })}
      </div>
    </>
  );
}
