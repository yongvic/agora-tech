import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";
import { TYPES_SOUTIEN, type TypeSoutien } from "@/lib/partenaires";
import { repondreProposition } from "../partenaire/actions";
import { aTraiterParCommunaute } from "@/lib/communaute-active";
import { choisirCommunaute } from "./choix-actions";
import { chargerEspace, demandesDe, evenementsDe, LIBELLE_STATUT_COMMUNAUTE } from "./donnees";
import { AucuneCommunaute, BilanAFaire, BoutonReserver, CarteEvenement, CheckinProche, ContreProposition, lienAction, Vide } from "./elements";

export const metadata: Metadata = { title: "Ma communauté" };

// R-01 Tableau de bord du responsable (refonte du 18/12) : tient sur un écran d'ordinateur.
// En haut, quatre chiffres cliquables (ce qui attend une action en premier), puis les actions du jour
// et les prochains événements côte à côte. Le détail est dans les sous-pages (barre latérale).
export default function TableauDeBord() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

function Tuile({ href, n, libelle, urgent = false }: { href: string; n: number; libelle: string; urgent?: boolean }) {
  const aTraiter = urgent && n > 0;
  return (
    <Link
      href={href}
      className={`grid content-start gap-1 rounded-carte border-[1.5px] p-4 shadow-carte hover:border-laterite ${aTraiter ? "border-alerte/40 bg-alerte-doux" : "border-transparent bg-surface"}`}
    >
      <b className={`font-titre text-4xl leading-none font-extrabold ${aTraiter ? "text-alerte" : ""}`}>{n}</b>
      <span className="text-sm text-encre-2">{libelle}</span>
    </Link>
  );
}

async function Contenu() {
  const { user, role, communautes, active } = await chargerEspace();
  if (!active) {
    return (
      <CoquilleEspace user={user} role={role} titre={<>Ma <em>communauté</em></>}>
        <AucuneCommunaute />
      </CoquilleEspace>
    );
  }
  const maintenant = maintenantMs();
  const [{ enCoursOuProche, aVenir, bilansAFaire }, { contrePropositions }, enAttente, propositions, aTraiter] = await Promise.all([
    evenementsDe(active.id, maintenant),
    demandesDe(active.id, maintenant),
    db.membreCommunaute.count({ where: { communauteId: active.id, statut: "en_attente" } }),
    db.propositionSoutien.findMany({
      where: { communauteId: active.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, type: true, message: true, statut: true, partenaire: { select: { nom: true, secteur: true, user: { select: { name: true, email: true } } } } },
    }),
    aTraiterParCommunaute(user.id),
  ]);
  // Une autre communauté gérée attend une action : on le dit en haut, avec un bouton pour y passer.
  const autres = communautes.filter((c) => c.id !== active.id && (aTraiter.get(c.id) ?? 0) > 0);
  const propositionsEnAttente = propositions.filter((p) => p.statut === "envoyee");
  const rienAFaire = enCoursOuProche.length + bilansAFaire.length + contrePropositions.length + propositionsEnAttente.length === 0;
  const validee = active.statut === "validee";

  return (
    <CoquilleEspace
      user={user}
      role={role}
      communaute
      titre={<>Bonjour <em>{user.name.split(" ")[0]}</em></>}
      // Plusieurs communautés : le sélecteur affiche déjà le nom.
      sousTitre={communautes.length > 1 ? LIBELLE_STATUT_COMMUNAUTE[active.statut] : `${active.nom} · ${LIBELLE_STATUT_COMMUNAUTE[active.statut]}`}
      actions={validee ? <BoutonReserver /> : undefined}
    >
      {autres.length > 0 && (
        <form action={choisirCommunaute} className="grid gap-2">
          {autres.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-carte bg-alerte-doux p-4 text-sm shadow-carte">
              <span>
                <b>{c.nom}</b> : {aTraiter.get(c.id)} élément{(aTraiter.get(c.id) ?? 0) > 1 ? "s" : ""} à traiter
              </span>
              <button type="submit" name="communauteId" value={c.id} className="min-h-11 rounded-full border-[1.5px] border-encre-2 px-4 font-bold">
                Afficher {c.nom}
              </button>
            </div>
          ))}
        </form>
      )}

      <section aria-label="En un coup d'œil" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tuile href="/communaute/membres?statut=en_attente" n={enAttente} libelle={`membre${enAttente > 1 ? "s" : ""} en attente`} urgent />
        <Tuile href="/communaute/demandes" n={contrePropositions.length} libelle={`réponse${contrePropositions.length > 1 ? "s" : ""} à donner à l'IFT`} urgent />
        <Tuile href="/communaute/evenements?vue=bilans" n={bilansAFaire.length} libelle={`bilan${bilansAFaire.length > 1 ? "s" : ""} à faire`} urgent />
        <Tuile href="/communaute/evenements" n={aVenir.length + enCoursOuProche.length} libelle={`événement${aVenir.length + enCoursOuProche.length > 1 ? "s" : ""} à venir`} />
      </section>

      <div className="grid gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="titre-afaire" className="grid content-start gap-2">
          <h2 id="titre-afaire" className="titre mt-2 text-xl">
            À <em>faire</em>
          </h2>
          {rienAFaire && <Vide>Rien d&apos;urgent aujourd&apos;hui.</Vide>}
          {enCoursOuProche.map((e) => <CheckinProche key={e.slug} e={e} maintenant={maintenant} />)}
          {contrePropositions.map((d) => <ContreProposition key={d.id} d={d} />)}
          {bilansAFaire.map((e) => <BilanAFaire key={e.slug} e={e} />)}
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

        <section aria-labelledby="titre-prochains" className="grid content-start gap-2">
          <div className="mt-2 flex items-center justify-between gap-2">
            <h2 id="titre-prochains" className="titre text-xl">
              Prochains <em>événements</em>
            </h2>
            <Link href="/communaute/evenements" className="inline-flex min-h-11 items-center text-sm font-bold text-lien">
              Tout voir →
            </Link>
          </div>
          {aVenir.length === 0 ? (
            <Vide>Aucun événement prévu. Chaque événement commence par une réservation de salle.</Vide>
          ) : (
            aVenir.slice(0, 3).map((e) => <CarteEvenement key={e.slug} e={e} maintenant={maintenant} detail={null} />)
          )}
        </section>
      </div>

      {propositions.length > 0 && (
        <section id="propositions" aria-labelledby="titre-propositions" className="scroll-mt-4">
          <h2 id="titre-propositions" className="titre mt-4 text-xl">
            Propositions de <em>soutien</em>
          </h2>
          <ul className="mt-2 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {propositions.map((x) => (
              <li key={x.id}>
                <Carte className="h-full p-4 text-sm">
                  <b>{x.partenaire.nom}</b> <span className="text-encre-2">· {x.partenaire.secteur}</span>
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
    </CoquilleEspace>
  );
}
