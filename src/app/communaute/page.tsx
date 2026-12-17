import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { BadgeDemande } from "@/components/demandes";
import { CoquilleEspace, EtatVide } from "@/components/espace";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { initiales, THEMES, type Reseaux } from "@/lib/communautes";
import { heure, jourCourt, maintenantMs, momentRelatif, numeroDemande } from "@/lib/evenements";
import { TYPES_SOUTIEN, type TypeSoutien } from "@/lib/partenaires";
import { exigerRole } from "@/lib/session";
import { repondreProposition } from "../partenaire/actions";
import { FormulaireVitrine } from "./formulaire-vitrine";
import { FormulaireLogo } from "./formulaire-logo";
import { stockageActif } from "@/lib/fichiers";
import { Traduction } from "@/components/traduction";
import { iaActive } from "@/lib/ia/gemini";
import { deciderMembre, reglerAdhesion } from "./membres-actions";
import { QUESTION_MAX, QUESTIONS_MAX, questionsAdhesion, reponsesAdhesion } from "@/lib/adhesions";
import { ACCENTS_IFT } from "@/lib/identite-communaute";
import { BoutonAttente } from "@/components/bouton-attente";

export const metadata: Metadata = { title: "Ma communauté" };

const H = 3600_000;
const J = 24 * H;

const LIBELLE_STATUT_COMMUNAUTE = {
  validee: "Page publique en ligne",
  candidature: "Candidature en cours d'examen par l'IFT",
  refusee: "Candidature refusée",
  suspendue: "Suspendue par l'IFT : contacte l'IFT",
} as const;

// R-01 Espace responsable : d'abord ce qui demande une action aujourd'hui
// (check-in, réponse à l'IFT, bilan, proposition), puis les événements, puis la page publique.
export default function EspaceCommunaute() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

// Carte d'action : le texte, puis l'action (sous le texte sur téléphone, à droite sur ordinateur).
const lienAction = "flex min-h-16 flex-col items-start gap-3 rounded-carte p-4 shadow-carte sm:flex-row sm:items-center sm:justify-between";

async function Contenu() {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const communautes = await db.communaute.findMany({
    where: { responsables: { some: { userId: user.id } } },
    orderBy: { nom: "asc" },
    select: { id: true, slug: true, nom: true, statut: true, description: true, descriptionEn: true, logo: true, themes: true, siteWeb: true, reseaux: true, modeAdhesion: true, questionsAdhesion: true, couleurAccent: true, frequence: true },
  });
  const ids = communautes.map((c) => c.id);
  const maintenant = maintenantMs();
  const [evenements, demandes, propositions] = await Promise.all([
    db.evenement.findMany({
      where: { communauteId: { in: ids }, statut: "publie", fin: { gte: new Date(maintenant - 30 * J) } },
      orderBy: { debut: "asc" },
      select: {
        slug: true,
        titre: true,
        debut: true,
        fin: true,
        capacite: true,
        salle: { select: { nom: true } },
        communaute: { select: { nom: true } },
        demande: { select: { numero: true } },
        bilan: { select: { id: true } },
        _count: { select: { inscriptions: { where: { statut: "inscrit" } } } },
      },
    }),
    db.demandeSalle.findMany({
      where: { communauteId: { in: ids } },
      orderBy: { debut: "desc" },
      take: 40,
      select: { id: true, numero: true, titre: true, statut: true, debut: true, contreDebut: true, salle: { select: { nom: true } }, communaute: { select: { nom: true } } },
    }),
    db.propositionSoutien.findMany({
      where: { communauteId: { in: ids } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, type: true, message: true, statut: true, communaute: { select: { nom: true } }, partenaire: { select: { nom: true, secteur: true, user: { select: { name: true, email: true } } } } },
    }),
  ]);

  const enCoursOuProche = evenements.filter((e) => e.fin.getTime() >= maintenant && e.debut.getTime() <= maintenant + 18 * H);
  const bilansAFaire = evenements.filter((e) => e.fin.getTime() < maintenant && !e.bilan);
  const aVenir = evenements.filter((e) => e.debut.getTime() > maintenant + 18 * H);
  const contrePropositions = demandes.filter((d) => d.statut === "contre_proposition");
  const enExamen = demandes.filter((d) => d.statut === "en_attente");
  // Historique : ce qui est clos (refusé, annulé, ou validé et déjà passé). Les validées à venir sont plus haut.
  const historique = demandes.filter((d) => d.statut === "refusee" || d.statut === "annulee" || (d.statut === "validee" && d.debut.getTime() < maintenant));
  const propositionsEnAttente = propositions.filter((p) => p.statut === "envoyee");
  const peutReserver = communautes.some((c) => c.statut === "validee");
  const numeroWhatsapp = process.env.WHATSAPP_NUMERO?.trim();
  // Plusieurs communautés : chaque ligne dit à laquelle elle se rapporte.
  const deQui = (c: { nom: string }) => (communautes.length > 1 ? ` · ${c.nom}` : "");
  const rienAFaire = enCoursOuProche.length + bilansAFaire.length + contrePropositions.length + propositionsEnAttente.length === 0;

  return (
    <CoquilleEspace user={user} role={role} titre={<>Ma <em>communauté</em></>} sousTitre={communautes.map((c) => c.nom).join(" · ") || undefined}>
      {communautes.length === 0 && (
        <EtatVide etiquette="Aucune communauté rattachée à ton compte">
          Si tu es le contact d&apos;une communauté validée, confirme l&apos;adresse email de ton passeport (même email que la candidature) :
          le lien se fait alors tout seul. Sinon, l&apos;IFT le confirme depuis son espace.
        </EtatVide>
      )}

      {communautes.length > 0 && (
        <section aria-labelledby="titre-afaire" className="grid grid-cols-1 gap-2">
          <h2 id="titre-afaire" className="titre mt-2 text-xl">
            À <em>faire</em>
          </h2>
          {rienAFaire && <p className="rounded-carte bg-surface p-4 text-sm text-encre-2 shadow-carte">Rien d&apos;urgent. Tes prochains événements sont listés plus bas.</p>}
          {enCoursOuProche.map((e) => {
            const enCours = e.debut.getTime() <= maintenant;
            return (
              <Link key={e.slug} href={`/communaute/checkin/${e.slug}`} className={`${lienAction} bg-bloc text-sur-bloc`}>
                <span className="min-w-0">
                  <span className="etiquette !text-sur-bloc/75">{enCours ? "En ce moment" : momentRelatif(e.debut, maintenant)}</span>
                  <b className="block font-titre text-lg leading-tight font-bold uppercase">{e.titre}</b>
                  <span className="text-sm text-sur-bloc/80">{e._count.inscriptions} inscrit{e._count.inscriptions > 1 ? "s" : ""} · {e.salle?.nom ?? "IFT"}{deQui(e.communaute)}</span>
                </span>
                <span className="shrink-0 rounded-full bg-laterite px-4 py-2.5 text-sm font-bold text-white">Ouvrir le check-in</span>
              </Link>
            );
          })}
          {contrePropositions.map((d) => (
            <Link key={d.id} href={`/communaute/demandes/${d.numero}`} className={`${lienAction} bg-laterite-doux`}>
              <span className="min-w-0">
                <span className="etiquette">L&apos;IFT propose un autre créneau</span>
                <b className="block truncate">{d.titre}</b>
                {d.contreDebut && <span className="text-sm text-encre-2">{jourCourt(d.contreDebut)} · {heure(d.contreDebut)}{deQui(d.communaute)}</span>}
              </span>
              <span className="shrink-0 text-sm font-bold text-lien">Répondre →</span>
            </Link>
          ))}
          {bilansAFaire.map((e) => (
            <Link key={e.slug} href={`/communaute/apres/${e.slug}`} className={`${lienAction} bg-surface`}>
              <span className="min-w-0">
                <span className="etiquette">Après l&apos;événement du {jourCourt(e.debut)}</span>
                <b className="block truncate">{e.titre}</b>
                <span className="text-sm text-encre-2">Bilan, compte rendu et photos{deQui(e.communaute)}</span>
              </span>
              <span className="shrink-0 text-sm font-bold text-lien">Faire le bilan →</span>
            </Link>
          ))}
          {propositionsEnAttente.length > 0 && (
            <a href="#propositions" className={`${lienAction} bg-surface`}>
              <span>
                <b className="block">
                  {propositionsEnAttente.length} proposition{propositionsEnAttente.length > 1 ? "s" : ""} de soutien à lire
                </b>
                <span className="text-sm text-encre-2">De la part de partenaires de l&apos;IFT</span>
              </span>
              <span className="shrink-0 text-sm font-bold text-lien">Voir ↓</span>
            </a>
          )}
        </section>
      )}

      {communautes.length > 0 && (
        <section aria-labelledby="titre-evenements" className="grid grid-cols-1 gap-2">
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="titre-evenements" className="titre text-xl">
              Prochains <em>événements</em>
            </h2>
            {peutReserver && (
              <Link href="/communaute/demandes/nouvelle" className="inline-flex min-h-11 items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
                Réserver une salle
              </Link>
            )}
          </div>
          {peutReserver && (
            <p className="text-sm text-encre-2">
              Par WhatsApp, écris au numéro Agora Tech
              {numeroWhatsapp ? <span className="font-mono"> ({numeroWhatsapp})</span> : null} depuis le téléphone enregistré dans{" "}
              <Link href="/mon-espace/passeport" className="font-bold text-lien">ton passeport</Link>.
              On te demande le nom de la communauté et l&apos;email du compte avant d&apos;enregistrer la demande.
            </p>
          )}
          {aVenir.length === 0 && enExamen.length === 0 ? (
            <p className="rounded-carte bg-surface p-4 text-sm text-encre-2 shadow-carte">
              Aucun événement prévu. Chaque événement commence par une réservation de salle : l&apos;IFT la valide, puis
              l&apos;événement est publié dans l&apos;agenda.
            </p>
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {aVenir.map((e) => (
                <li key={e.slug}>
                  <Link href={e.demande ? `/communaute/demandes/${e.demande.numero}` : `/evenements/${e.slug}`} className="grid gap-1 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
                    <span className="flex items-center justify-between gap-2">
                      <span className="etiquette">{momentRelatif(e.debut, maintenant)}</span>
                      <span className="text-xs font-semibold text-encre-2">
                        {e._count.inscriptions} / {e.capacite} inscrit{e._count.inscriptions > 1 ? "s" : ""}
                      </span>
                    </span>
                    <b className="text-[15px] leading-tight">{e.titre}</b>
                    <span className="text-sm text-encre-2">{e.salle?.nom ?? "IFT"}{deQui(e.communaute)} · gérer, écrire aux inscrits, annuler</span>
                  </Link>
                </li>
              ))}
              {enExamen.map((d) => (
                <li key={d.id}>
                  <Link href={`/communaute/demandes/${d.numero}`} className="grid gap-1 rounded-carte border-[1.5px] border-dashed border-trait p-4 hover:border-laterite">
                    <span className="flex items-center justify-between gap-2">
                      <span className="etiquette">{jourCourt(d.debut)} · {d.salle.nom}</span>
                      <BadgeDemande statut={d.statut} />
                    </span>
                    <b className="text-[15px] leading-tight">{d.titre}</b>
                    <span className="text-sm text-encre-2">Demande {numeroDemande(d.numero)} : l&apos;IFT examine la salle demandée.</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {propositions.length > 0 && (
        <section id="propositions" aria-labelledby="titre-propositions" className="scroll-mt-4">
          <h2 id="titre-propositions" className="titre mt-4 text-xl">
            Propositions de <em>soutien</em>
          </h2>
          <ul className="mt-2 grid grid-cols-1 gap-3">
            {propositions.map((x) => (
              <li key={x.id}>
                <Carte className="p-4 text-sm">
                  <b>{x.partenaire.nom}</b> <span className="text-encre-2">· {x.partenaire.secteur} · pour {x.communaute.nom}</span>
                  <span className="etiquette block">{TYPES_SOUTIEN[x.type as TypeSoutien] ?? x.type}</span>
                  <p className="mt-1.5 whitespace-pre-line">{x.message}</p>
                  {x.statut === "envoyee" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <form action={repondreProposition}>
                        <input type="hidden" name="id" value={x.id} />
                        <input type="hidden" name="reponse" value="accepter" />
                        <button type="submit" className="min-h-11 rounded-full bg-laterite px-4 font-bold text-white">
                          Accepter et échanger nos emails
                        </button>
                      </form>
                      <form action={repondreProposition}>
                        <input type="hidden" name="id" value={x.id} />
                        <input type="hidden" name="reponse" value="decliner" />
                        <button type="submit" className="min-h-11 rounded-full border-[1.5px] border-trait px-4 font-bold">
                          Décliner
                        </button>
                      </form>
                    </div>
                  ) : x.statut === "acceptee" ? (
                    <p className="mt-2 text-encre-2">
                      Acceptée · contact : {x.partenaire.user.name}, {x.partenaire.user.email}
                    </p>
                  ) : (
                    <p className="mt-2 text-encre-2">Déclinée</p>
                  )}
                </Carte>
              </li>
            ))}
          </ul>
        </section>
      )}

      {historique.length > 0 && (
        <details className="mt-4 rounded-carte bg-surface p-4 shadow-carte">
          <summary className="min-h-11 cursor-pointer content-center font-bold">Historique des demandes ({historique.length})</summary>
          <ul className="mt-2 grid grid-cols-1 gap-2">
            {historique.map((d) => (
              <li key={d.id}>
                <Link href={`/communaute/demandes/${d.numero}`} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border-[1.5px] border-trait px-3 py-2 hover:border-laterite">
                  <span className="min-w-0">
                    <span className="etiquette block">{jourCourt(d.debut)} · {numeroDemande(d.numero)}</span>
                    <span className="block truncate text-sm font-semibold">{d.titre}</span>
                  </span>
                  <BadgeDemande statut={d.statut} />
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      {communautes.some((c) => c.statut === "validee") && (
        <Link href="/communaute/intervenants" className="flex min-h-11 items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
          <span>
            <b className="block">Intervenants</b>
            <span className="block text-sm text-encre-2">Inviter tes intervenants dans l&apos;annuaire public, avec leur accord</span>
          </span>
          <span aria-hidden>→</span>
        </Link>
      )}

      {communautes.map((c) => (
        <section key={c.id} aria-labelledby={`page-${c.id}`} className="rounded-carte bg-surface p-4 shadow-carte">
          <h2 id={`page-${c.id}`} className="titre text-xl">
            {communautes.length > 1 ? <>Page d&apos;arrivée de <em>{c.nom}</em></> : <>Page d&apos;<em>arrivée</em></>}
          </h2>
          <p className="mt-1 text-sm text-encre-2">{LIBELLE_STATUT_COMMUNAUTE[c.statut]}. Le logo et le texte sont ceux de la page publique.</p>
          <div className="mt-4">
            {c.statut === "validee" && (
              <Link href={`/communautes/${c.slug}`} className="mb-4 inline-flex min-h-11 items-center text-sm font-bold text-lien">
                Voir la page publique →
              </Link>
            )}
            <div className="mb-4 grid gap-2">
              <span className="libelle">Logo</span>
              <FormulaireLogo communauteId={c.id} initiales={initiales(c.nom)} logo={c.logo} actif={stockageActif} />
            </div>
            <FormulaireVitrine c={{ ...c, reseaux: (c.reseaux ?? {}) as Record<string, string> satisfies Reseaux }} themes={THEMES} />
            <div className="mt-4">
              <Traduction cible="communaute" id={c.id} texteEn={c.descriptionEn} ia={iaActive} />
            </div>
          </div>
        </section>
      ))}
      {communautes.filter((c) => c.statut === "validee").map((c) => <GestionMembres key={`membres-${c.id}`} c={c} />)}
    </CoquilleEspace>
  );
}

async function GestionMembres({ c }: { c: { id: string; nom: string; modeAdhesion: string; questionsAdhesion: unknown; couleurAccent: string | null; frequence: string | null } }) {
  const membres = await db.membreCommunaute.findMany({
    where: { communauteId: c.id }, orderBy: { demandeLe: "desc" },
    select: { userId: true, statut: true, reponses: true, user: { select: { name: true, email: true } } },
  });
  const questions = questionsAdhesion(c.questionsAdhesion);
  const champ = "min-h-11 w-full rounded-lg border border-encre-2 bg-fond px-3";
  const bouton = "min-h-11 rounded-full bg-laterite px-4 text-sm font-bold text-white";
  return <section aria-labelledby={`membres-${c.id}`} className="grid gap-4 rounded-carte bg-surface p-5 shadow-carte">
    <h2 id={`membres-${c.id}`} className="titre text-xl">Les <em>membres</em> · {c.nom}</h2>
    <form action={reglerAdhesion} className="grid gap-4">
      <input type="hidden" name="communauteId" value={c.id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Adhésion
          <select name="mode" defaultValue={c.modeAdhesion} className={champ}><option value="libre">Libre</option><option value="validation">Après validation</option></select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Accent de la fiche
          <select name="accent" defaultValue={ACCENTS_IFT.find(a => a === c.couleurAccent) ?? ""} className={champ}><option value="">Par défaut</option>{ACCENTS_IFT.map((a, i) => <option key={a} value={a}>{["Bleu IFT", "Ciel", "Rouge", "Jaune"][i]}</option>)}</select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Rythme des rencontres
          <input name="frequence" maxLength={100} defaultValue={c.frequence ?? ""} className={champ} />
        </label>
      </div>
      <fieldset className="grid gap-2">
        <legend className="font-bold">Questions facultatives</legend>
        <p className="text-sm text-encre-2">Laisse les champs vides si tu n’as pas de question. Ne demande pas de données sensibles.</p>
        {Array.from({ length: QUESTIONS_MAX }, (_, i) => <label key={i} className="grid gap-1 text-sm font-semibold">Question {i + 1}
          <input name={`question-${i}`} maxLength={QUESTION_MAX} defaultValue={questions[i] ?? ""} className={champ} />
        </label>)}
      </fieldset>
      <button type="submit" className={`justify-self-start ${bouton}`}>Enregistrer les réglages</button>
    </form>
    <p className="text-sm text-encre-2">{membres.filter(m => m.statut === "membre").length} membre(s) · {membres.filter(m => m.statut === "en_attente").length} demande(s) en attente</p>
    <a href={`/communaute/membres/${c.id}.csv`} className="inline-flex min-h-11 w-fit items-center font-bold text-lien">Exporter les membres en CSV</a>
    {membres.length === 0 ? <p className="text-sm text-encre-2">Aucune demande ou adhésion pour le moment.</p> : <ul className="grid gap-2">
      {membres.map(m => <li key={m.userId} className="grid min-w-0 gap-2 rounded-xl border border-trait p-3">
        <div className="break-all"><b>{m.user.name}</b><p className="text-sm text-encre-2">{m.user.email} · {{ en_attente: "En attente", membre: "Membre", refusee: "Demande refusée" }[m.statut]}</p></div>
        {reponsesAdhesion(m.reponses).length > 0 && <details>
          <summary className="min-h-11 cursor-pointer font-semibold text-lien">Réponses facultatives</summary>
          <dl className="grid gap-2 break-words text-sm">{reponsesAdhesion(m.reponses).map(({ question, reponse }, i) => <div key={i}><dt className="font-bold">{question}</dt><dd className="whitespace-pre-wrap">{reponse}</dd></div>)}</dl>
        </details>}
        {m.statut === "membre" ? <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-encre-2 px-4 text-sm font-bold">Retirer le membre</summary>
          <form action={deciderMembre} className="mt-2">
            <input type="hidden" name="communauteId" value={c.id} />
            <input type="hidden" name="userId" value={m.userId} />
            <BoutonAttente name="decision" value="retirer" enCours="Retrait…" className="min-h-11 rounded-full bg-danger px-4 text-sm font-bold text-white">Oui, retirer {m.user.name}</BoutonAttente>
          </form>
        </details> : <form action={deciderMembre} className="flex flex-wrap gap-2">
          <input type="hidden" name="communauteId" value={c.id} />
          <input type="hidden" name="userId" value={m.userId} />
          {m.statut === "en_attente" && <BoutonAttente name="decision" value="membre" className={bouton}>Accepter</BoutonAttente>}
          <BoutonAttente name="decision" value={m.statut === "en_attente" ? "refusee" : "retirer"} className="min-h-11 rounded-full border border-encre-2 px-4 text-sm font-bold">{m.statut === "en_attente" ? "Refuser" : "Effacer la demande"}</BoutonAttente>
        </form>}
      </li>)}
    </ul>}
  </section>;
}
