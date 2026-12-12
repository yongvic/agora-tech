import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Colonnes, Repartition, Tuile } from "@/components/graphiques";
import { Carte } from "@/components/ui";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { anneesDisponibles, calculerImpact, LIBELLE_STATUT, LIBELLE_TRANCHE, MOIS_COURTS, note, pourcent } from "@/lib/impact";
import { exigerRole } from "@/lib/session";
import { iaActive } from "@/lib/ia/gemini";
import { QuestionImpact } from "./question";
import { EnvoiRapport } from "./envoi-rapport";

export const metadata: Metadata = { title: "Impact · Admin" };

// A-08 Impact : filtres en une ligne, indicateurs, graphiques, rapport annuel.
export default function PageImpact(props: PageProps<"/admin/impact">) {
  return (
    <>
      <p className="etiquette">Écosystème</p>
      <h1 className="titre mt-1 text-3xl">
        <em>Impact</em> des communautés
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement lignes={5} /></div>}>
        <Contenu searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const texte = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

async function Contenu({ searchParams }: { searchParams: PageProps<"/admin/impact">["searchParams"] }) {
  await exigerRole("admin_ift");
  const sp = await searchParams;
  const anneeCourante = new Date(maintenantMs()).getUTCFullYear();
  const [annees, communautes] = await Promise.all([
    anneesDisponibles(anneeCourante),
    db.communaute.findMany({ where: { statut: { in: ["validee", "suspendue"] } }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
  ]);
  const anneeDemandee = Number(texte(sp.annee));
  const annee = annees.includes(anneeDemandee) ? anneeDemandee : anneeCourante;
  const communauteId = communautes.some((c) => c.id === texte(sp.communaute)) ? texte(sp.communaute) : undefined;
  const theme = (THEMES as readonly string[]).includes(texte(sp.theme) ?? "") ? texte(sp.theme) : undefined;
  const i = await calculerImpact({ annee, communauteId, theme }, maintenantMs());
  const filtre = Boolean(communauteId || theme);

  return (
    <>
      <form className="mt-6 flex flex-wrap items-end gap-3">
        <Selecteur nom="annee" libelle="Année" valeur={String(annee)} options={annees.map((a) => [String(a), String(a)])} />
        <Selecteur nom="communaute" libelle="Communauté" valeur={communauteId ?? ""} options={[["", "Toutes"], ...communautes.map((c) => [c.id, c.nom] as [string, string])]} />
        <Selecteur nom="theme" libelle="Thème" valeur={theme ?? ""} options={[["", "Tous"], ...THEMES.map((t) => [t, t] as [string, string])]} />
        <button type="submit" className="min-h-10 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
          Appliquer
        </button>
        {!filtre && (
          <a href={`/admin/impact/rapport?annee=${annee}`} className="ml-auto min-h-10 content-center rounded-full bg-laterite px-4 text-sm font-bold text-white">
            Rapport annuel {annee} (PDF)
          </a>
        )}
      </form>
      {!filtre && <EnvoiRapport annee={annee} />}

      {iaActive && <QuestionImpact />}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Tuile valeur={String(i.evenements)} libelle="Événements" detail={`${i.communautesActives} communauté${i.communautesActives > 1 ? "s" : ""} active${i.communautesActives > 1 ? "s" : ""}`} />
        <Tuile valeur={String(i.participantsUniques)} libelle="Participants uniques" detail={`${i.presences} présence${i.presences > 1 ? "s" : ""}${i.expressNonConfirmees ? `, dont ${i.expressNonConfirmees} express non confirmée${i.expressNonConfirmees > 1 ? "s" : ""}` : ""}`} />
        <Tuile valeur={pourcent(i.tauxRetour)} libelle="Taux de retour" detail="venus au moins 2 fois" />
        <Tuile valeur={pourcent(i.partFemmes)} libelle="Part de femmes" detail={`sur ${i.genreConnu} réponse${i.genreConnu > 1 ? "s" : ""}`} />
        <Tuile valeur={pourcent(i.tauxPresence)} libelle="Taux de présence" detail="présents / inscrits" />
        <Tuile valeur={note(i.noteMoyenne)} libelle="Note moyenne" detail={`${i.nombreAvis} avis`} />
      </div>

      {i.evenements === 0 ? (
        <Carte className="mt-6 p-6 text-sm text-encre-2">Aucun événement publié pour ces filtres.</Carte>
      ) : (
        <>
          <Carte className="mt-6 p-5">
            <Colonnes
              titre={`Participants par mois en ${annee}`}
              donnees={i.parMois.map((m) => ({
                libelle: MOIS_COURTS[m.mois],
                valeur: m.participants,
                info: `${MOIS_COURTS[m.mois]} ${annee} : ${m.participants} participant${m.participants > 1 ? "s" : ""}, ${m.evenements} événement${m.evenements > 1 ? "s" : ""}`,
              }))}
            />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-mono text-xs uppercase text-encre-2">Voir le tableau</summary>
              <table className="mt-2 w-full max-w-md">
                <thead>
                  <tr className="text-left">
                    <th className="etiquette py-1">Mois</th>
                    <th className="etiquette py-1 text-right">Événements</th>
                    <th className="etiquette py-1 text-right">Participants</th>
                  </tr>
                </thead>
                <tbody>
                  {i.parMois.map((m) => (
                    <tr key={m.mois} className="border-t border-trait">
                      <td className="py-1">{MOIS_COURTS[m.mois]}</td>
                      <td className="py-1 text-right font-mono">{m.evenements}</td>
                      <td className="py-1 text-right font-mono">{m.participants}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </Carte>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Carte className="p-5">
              <Repartition
                titre="Tranches d'âge"
                lignes={Object.entries(LIBELLE_TRANCHE).map(([k, l]) => ({ libelle: l, valeur: i.tranches.compte[k] }))}
                nonRenseigne={i.tranches.nonRenseigne}
              />
            </Carte>
            <Carte className="p-5">
              <Repartition
                titre="Situation"
                lignes={Object.entries(LIBELLE_STATUT).map(([k, l]) => ({ libelle: l, valeur: i.statuts.compte[k] }))}
                nonRenseigne={i.statuts.nonRenseigne}
              />
            </Carte>
          </div>

          {!communauteId && (
            <Carte className="mt-6 overflow-x-auto">
              <h2 className="titre px-5 pt-5 pb-2 text-lg">Communautés les plus suivies</h2>
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="etiquette px-5 py-2">Communauté</th>
                    <th className="etiquette px-5 py-2 text-right">Événements</th>
                    <th className="etiquette px-5 py-2 text-right">Participants uniques</th>
                    <th className="etiquette px-5 py-2 text-right" title="Moyenne pondérée : peu d'avis = rapprochée de la moyenne générale">
                      Note pondérée
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {i.topCommunautes.map((c) => (
                    <tr key={c.slug} className="border-t border-trait">
                      <td className="px-5 py-2.5 font-semibold">
                        <Link href={`/communautes/${c.slug}`}>{c.nom}</Link>
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono">{c.evenements}</td>
                      <td className="px-5 py-2.5 text-right font-mono">{c.participants}</td>
                      <td className="px-5 py-2.5 text-right font-mono">
                        {note(c.note)} <span className="text-encre-2">({c.avis})</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Carte>
          )}
        </>
      )}
    </>
  );
}

function Selecteur({ nom, libelle, valeur, options }: { nom: string; libelle: string; valeur: string; options: [string, string][] }) {
  return (
    <label className="grid gap-1">
      <span className="libelle">{libelle}</span>
      <select name={nom} defaultValue={valeur} className="min-h-10 rounded-lg border-[1.5px] border-trait bg-surface px-2 text-sm">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
