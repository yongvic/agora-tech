import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { jourLong, maintenantMs } from "@/lib/evenements";
import { lireSession } from "@/lib/session";
import { CATEGORIES, editionCourante, laureats, ORDRE_CATEGORIES, peutVoter } from "@/lib/trophees";
import { voter } from "./actions";

export const metadata: Metadata = {
  title: "Trophées",
  description: "Les Trophées Tech de l'Institut français du Togo : présélection par les données, vote du public.",
};

const lienCible = (n: { cibleType: string; cibleId: string }, slugs: Map<string, string>) =>
  n.cibleType === "evenement" ? `/evenements/${slugs.get(n.cibleId)}` : `/communautes/${slugs.get(n.cibleId)}`;

// P-09 Trophées et U-06 vote.
export default function PageTrophees() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Institut français du Togo</p>
        <h1 className="titre mt-2 text-4xl sm:text-5xl">
          Les <em>Trophées</em> Tech
        </h1>
        <p className="mt-3 max-w-2xl text-encre-2">
          Les nominés sont choisis à partir des vraies données de l&apos;année (notes, participation, régularité). Puis les participants
          votent : un vote par passeport et par catégorie.
        </p>
        <Suspense fallback={<div className="mt-8"><Chargement lignes={4} /></div>}>
          <Contenu />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu() {
  // La session d'abord : elle rend la page propre à chaque requête (vote personnel, heure de clôture).
  const session = await lireSession();
  const edition = await editionCourante();
  if (!edition) return <Carte className="mt-8 p-6 text-encre-2">La prochaine édition des Trophées sera annoncée ici.</Carte>;
  const ouvert = edition.statut === "vote_ouvert" && (!edition.voteFin || edition.voteFin.getTime() >= maintenantMs());
  const [mesVotes, eligible] = session
    ? await Promise.all([db.vote.findMany({ where: { editionId: edition.id, userId: session.user.id }, select: { nomineId: true } }), peutVoter(session.user.id, edition.annee)])
    : [[], false];
  const votes = new Set(mesVotes.map((v) => v.nomineId));
  const ids = (t: string) => edition.nomines.filter((n) => n.cibleType === t).map((n) => n.cibleId);
  const [evs, coms] = await Promise.all([
    db.evenement.findMany({ where: { id: { in: ids("evenement") } }, select: { id: true, slug: true } }),
    db.communaute.findMany({ where: { id: { in: ids("communaute") } }, select: { id: true, slug: true } }),
  ]);
  const slugs = new Map([...evs, ...coms].map((x) => [x.id, x.slug]));
  const gagnants = edition.statut === "publiee" ? laureats(edition.nomines) : null;

  return (
    <div className="mt-8 grid gap-8">
      <Carte className="flex flex-wrap items-center justify-between gap-3 p-5">
        <b className="font-titre text-2xl uppercase">Édition {edition.annee}</b>
        <span className="etiquette">
          {edition.statut === "publiee"
            ? "Lauréats annoncés"
            : ouvert
              ? `Vote ouvert${edition.voteFin ? ` jusqu'au ${jourLong(edition.voteFin)}` : ""}`
              : "Vote clos, résultats bientôt"}
        </span>
      </Carte>
      {ouvert && !session && (
        <p className="text-sm">
          <Link href="/connexion?suite=/trophees" className="font-bold text-lien">Connecte-toi</Link> avec ton passeport pour voter.
        </p>
      )}
      {ouvert && session && !eligible && <p className="text-sm text-encre-2">Pour voter, il faut avoir participé à au moins un événement à l&apos;IFT en {edition.annee}, présence enregistrée avec ton passeport.</p>}

      {ORDRE_CATEGORIES.map((cat) => {
        const nomines = edition.nomines.filter((n) => n.categorie === cat);
        if (nomines.length === 0) return null;
        const gagnant = gagnants?.get(cat);
        const total = nomines.reduce((s, n) => s + n._count.votes, 0);
        return (
          <section key={cat} aria-labelledby={`cat-${cat}`}>
            <h2 id={`cat-${cat}`} className="titre text-2xl">
              {CATEGORIES[cat].nom}
            </h2>
            <p className="text-sm text-encre-2">{CATEGORIES[cat].description}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {nomines.map((n) => {
                const choisi = votes.has(n.id);
                const laureat = gagnant?.id === n.id;
                return (
                  <li key={n.id}>
                    <Carte className={`flex h-full flex-col p-4 ${laureat ? "ring-2 ring-laterite" : choisi ? "ring-2 ring-ift" : ""}`}>
                      {laureat && <span className="etiquette !text-laterite">Lauréat {edition.annee}</span>}
                      <Link href={lienCible(n, slugs)} className="font-titre text-xl leading-tight font-extrabold uppercase">
                        {n.libelle}
                      </Link>
                      <span className="mt-1 font-mono text-xs text-encre-2">{n.detail}</span>
                      {gagnants && <span className="mt-1 font-mono text-xs">{total ? Math.round((n._count.votes / total) * 100) : 0} % des votes</span>}
                      {ouvert && eligible && (
                        <form action={voter} className="mt-auto pt-3">
                          <input type="hidden" name="nomineId" value={n.id} />
                          <button
                            type="submit"
                            disabled={choisi}
                            className={`min-h-11 rounded-full px-4 text-sm font-bold ${choisi ? "bg-ift text-white" : "border-[1.5px] border-trait"}`}
                          >
                            {choisi ? "Mon vote" : "Voter"}
                          </button>
                        </form>
                      )}
                    </Carte>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
