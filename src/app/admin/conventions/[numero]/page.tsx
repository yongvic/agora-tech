import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { BadgeConvention } from "@/components/conventions";
import { Carte } from "@/components/ui";
import { estIndicateur, INDICATEURS, JOUR, joursRestants, jourIso, statutAffiche, suiviEngagements } from "@/lib/conventions";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { changerStatutConvention } from "../actions";
import { FormulaireDocument, FormulaireProlonger } from "../formulaires";
import { BoutonAttente } from "@/components/bouton-attente";

export const metadata: Metadata = { title: "Convention · Admin" };

const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const chiffre = (v: number | null, indicateur: string | null) =>
  v === null ? "n.d." : indicateur === "note_moyenne" ? v.toFixed(1).replace(".", ",") : String(Math.round(v));

export default function PageConvention(props: PageProps<"/admin/conventions/[numero]">) {
  return (
    <>
      <Link href="/admin/conventions" className="etiquette">
        ← Conventions
      </Link>
      <Suspense fallback={<div className="mt-6"><Chargement lignes={4} /></div>}>
        <Contenu params={props.params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: { params: PageProps<"/admin/conventions/[numero]">["params"] }) {
  await exigerRole("admin_ift");
  const numero = Number((await params).numero);
  if (!Number.isInteger(numero)) notFound();
  const c = await db.convention.findUnique({
    where: { numero },
    include: { communaute: { select: { nom: true, slug: true } }, engagements: { orderBy: { ordre: "asc" } } },
  });
  if (!c) notFound();
  const maintenant = maintenantMs();
  const affiche = statutAffiche(c, maintenant);
  const suivi = await suiviEngagements(c, maintenant);
  const reste = joursRestants(c.dateEcheance, maintenant);

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="titre text-3xl">
          Convention <em>C-{String(c.numero).padStart(3, "0")}</em>
        </h1>
        <BadgeConvention statut={affiche} />
      </div>
      <p className="mt-1 text-encre-2">
        <Link href={`/communautes/${c.communaute.slug}`} className="font-semibold text-encre">
          {c.communaute.nom}
        </Link>{" "}
        · {c.objet}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="grid content-start gap-6">
          <Carte className="grid gap-3 p-5 text-sm sm:grid-cols-3">
            <Info libelle="Signée le" valeur={c.dateSignature ? jour.format(c.dateSignature) : "n.d."} />
            <Info libelle="Prend effet le" valeur={jour.format(c.dateEffet)} />
            <Info
              libelle="Échéance"
              valeur={jour.format(c.dateEcheance)}
              detail={affiche === "a_renouveler" ? `dans ${reste} jour${reste > 1 ? "s" : ""}` : undefined}
            />
          </Carte>

          <Carte className="p-5">
            <h2 className="titre text-xl">Engagements</h2>
            {c.engagements.length === 0 ? (
              <p className="mt-2 text-sm text-encre-2">Aucun engagement saisi.</p>
            ) : (
              <ul className="mt-3 grid gap-3">
                {c.engagements.map((e) => {
                  const s = suivi.get(e.id);
                  return (
                    <li key={e.id} className="rounded-xl border border-trait p-3.5">
                      <span className="etiquette">{e.partie === "ift" ? "L'IFT" : "La communauté"}</span>
                      <p className="mt-1 font-semibold">{e.description}</p>
                      {estIndicateur(e.indicateur) && e.cible !== null && (
                        <div className="mt-2.5">
                          <div className="flex justify-between font-mono text-xs">
                            <span>{INDICATEURS[e.indicateur]}</span>
                            <span className={s?.atteint ? "font-bold text-ift" : ""}>
                              {chiffre(s?.valeur ?? null, e.indicateur)} / {chiffre(e.cible, e.indicateur)} {s?.atteint ? "· atteint" : ""}
                            </span>
                          </div>
                          <span className="mt-1.5 block h-2 rounded-full bg-trait/50">
                            <span
                              className={`block h-full rounded-full ${s?.atteint ? "bg-ift" : "bg-laterite"}`}
                              style={{ width: `${Math.min(100, ((s?.valeur ?? 0) / e.cible) * 100)}%` }}
                            />
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 font-mono text-xs text-encre-2">Mesuré sur les événements publiés depuis la date d&apos;effet.</p>
          </Carte>

          {c.notes && (
            <Carte className="p-5">
              <h2 className="titre text-lg">Notes internes</h2>
              <p className="mt-2 text-sm whitespace-pre-line">{c.notes}</p>
            </Carte>
          )}
        </div>

        <aside className="grid content-start gap-4">
          <Carte className="grid gap-3 p-4">
            <h2 className="titre text-lg">Document <em>signé</em></h2>
            {c.document ? (
              <a href={`/admin/conventions/${c.numero}/document`} target="_blank" rel="noopener" className="font-semibold text-lien">
                Ouvrir le PDF ({c.documentNom ?? "convention.pdf"})
              </a>
            ) : (
              <p className="text-sm text-encre-2">Aucun PDF joint.</p>
            )}
            <FormulaireDocument numero={c.numero} aDocument={Boolean(c.document)} />
          </Carte>
          {c.statut === "brouillon" && (
            <Carte className="p-4">
              <form action={changerStatutConvention}>
                <input type="hidden" name="numero" value={c.numero} />
                <input type="hidden" name="statut" value="active" />
                <BoutonAttente enCours="Enregistrement…" className="min-h-11 w-full rounded-full bg-bloc font-bold text-sur-bloc">
                  Marquer comme signée
                </BoutonAttente>
              </form>
            </Carte>
          )}
          {c.statut !== "resiliee" && (
            <Carte className="p-4">
              <FormulaireProlonger numero={c.numero} minimum={jourIso(new Date(c.dateEcheance.getTime() + JOUR))} />
            </Carte>
          )}
          {c.statut === "active" && (
            <Carte className="p-4">
              <details>
                <summary className="flex min-h-11 w-full cursor-pointer items-center justify-center rounded-full border-[1.5px] border-danger font-bold text-danger">Résilier</summary>
                <form action={changerStatutConvention} className="mt-3 grid gap-2">
                  <input type="hidden" name="numero" value={c.numero} />
                  <input type="hidden" name="statut" value="resiliee" />
                  <p className="text-sm text-encre-2">Une convention résiliée ne peut plus être réactivée.</p>
                  <BoutonAttente enCours="Résiliation…" className="min-h-11 w-full rounded-full bg-danger font-bold text-white">
                    Oui, résilier la convention
                  </BoutonAttente>
                </form>
              </details>
            </Carte>
          )}
        </aside>
      </div>
    </>
  );
}

function Info({ libelle, valeur, detail }: { libelle: string; valeur: string; detail?: string }) {
  return (
    <div>
      <span className="etiquette">{libelle}</span>
      <b className="mt-1 block">{valeur}</b>
      {detail && <span className="font-mono text-xs font-semibold text-laterite">{detail}</span>}
    </div>
  );
}
