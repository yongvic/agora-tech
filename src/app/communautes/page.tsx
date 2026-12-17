import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { GrilleCommunautes } from "@/components/communautes";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { Chargement } from "@/components/chargement";
import { listerCommunautesPubliques } from "@/lib/communautes";
import { accentCommunaute } from "@/lib/identite-communaute";
import { db } from "@/lib/db";
import { heure, jourLong, maintenantMs } from "@/lib/evenements";

export const metadata: Metadata = {
  title: "Communautés",
  description: "Les communautés tech de Lomé partenaires de l'Institut français du Togo.",
};

// P-03 Annuaire des communautés (données en cache, mises à jour à chaque validation).
export default function AnnuaireCommunautes() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-10 sm:py-10">
        <Suspense fallback={<Chargement lignes={4} />}><ContenuAnnuaire /></Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function ContenuAnnuaire() {
  await io();
  const maintenant = new Date(maintenantMs());
  const finSemaine = new Date(maintenant);
  finSemaine.setUTCDate(maintenant.getUTCDate() + (7 - (maintenant.getUTCDay() || 7)));
  finSemaine.setUTCHours(23, 59, 59, 999);
  const [communautes, prochaines, evenements] = await Promise.all([
    listerCommunautesPubliques(),
    db.communaute.findMany({
      where: { statut: "validee" },
      select: {
        slug: true, modeAdhesion: true,
        _count: { select: { membres: { where: { statut: "membre" } } } },
        evenements: {
          where: { statut: "publie", fin: { gt: maintenant } },
          orderBy: [{ debut: "asc" }, { id: "asc" }], take: 1,
          select: { slug: true, titre: true, debut: true, format: true },
        },
      },
    }),
    db.evenement.findMany({
      where: { statut: "publie", debut: { lte: finSemaine }, fin: { gt: maintenant }, communaute: { statut: "validee" } },
      orderBy: [{ debut: "asc" }, { id: "asc" }], take: 3,
      select: { slug: true, titre: true, debut: true, format: true, communaute: { select: { nom: true, couleurAccent: true } } },
    }),
  ]);
  const infos = new Map(prochaines.map(c => [c.slug, c]));
  const cartes = communautes.map(({ slug, nom, description, themes, logo, couleurAccent }) => ({
    slug, nom, description, themes, logo, couleurAccent,
    membres: infos.get(slug)?._count.membres ?? 0,
    mode: infos.get(slug)?.modeAdhesion,
    prochain: infos.get(slug)?.evenements[0],
  })).sort((a, b) => (a.prochain?.debut.getTime() ?? Infinity) - (b.prochain?.debut.getTime() ?? Infinity) || a.nom.localeCompare(b.nom, "fr"));
  return (
    <>
        <section className="relative overflow-hidden rounded-[28px] bg-bloc px-6 py-10 text-sur-bloc sm:px-10 sm:py-14">
          <span aria-hidden className="absolute -right-16 -top-20 size-80 rounded-full border-[34px] border-laterite-vif/30" />
          <p className="etiquette !text-white/75">Le réseau · {communautes.length} communauté{communautes.length > 1 ? "s" : ""}</p>
          <h1 className="titre relative mt-3 max-w-3xl text-4xl sm:text-7xl">La tech de Lomé<br/><em>se retrouve ici.</em></h1>
          <p className="relative mt-5 max-w-xl text-white/90">Des collectifs pour apprendre, expérimenter et faire grandir les idées numériques au Togo.</p>
          <div className="relative mt-7 flex flex-wrap gap-3"><Link href="#annuaire" className="inline-flex min-h-12 items-center rounded-full bg-white px-5 font-bold text-[#11455F]">Explorer les communautés</Link><Link href="/#inscrire-communaute" className="inline-flex min-h-12 items-center rounded-full border border-white/50 px-5 font-bold text-white">Inscrire ma communauté</Link></div>
        </section>
        <section className="mt-10" aria-labelledby="titre-semaine">
          <div className="mb-4 flex items-end justify-between gap-4"><div><p className="etiquette">À l’affiche</p><h2 id="titre-semaine" className="titre mt-1 text-3xl">Cette semaine à <em>Lomé</em></h2></div><Link href="/agenda" className="text-sm font-bold text-lien">Tout l’agenda →</Link></div>
          {evenements.length ? <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {evenements.map(e => <li key={e.slug}>
              <Link href={`/evenements/${e.slug}`} className="block h-full rounded-2xl border-s-4 bg-surface p-4 shadow-carte hover:text-lien" style={{ borderColor: accentCommunaute(e.communaute.couleurAccent) }}>
                <time dateTime={e.debut.toISOString()} className="etiquette">{jourLong(e.debut)} · {heure(e.debut)}</time>
                <p className="mt-2 font-bold">{e.titre}</p>
                <p className="mt-1 text-sm text-encre-2">{e.format} · {e.communaute.nom}</p>
              </Link>
            </li>)}
          </ul> : <p className="rounded-2xl bg-surface p-4 text-sm text-encre-2">Aucune rencontre annoncée cette semaine. Découvre les prochains rendez-vous dans l’agenda.</p>}
        </section>
        <section id="annuaire" className="mt-10 scroll-mt-6" aria-labelledby="titre-annuaire">
          <h2 id="titre-annuaire" className="titre mb-4 text-3xl">Les <em>communautés</em></h2>
          {cartes.length > 0 ? (
            <GrilleCommunautes communautes={cartes} filtres />
          ) : (
            <Carte className="p-6">
              <p className="text-encre-2">Aucune communauté pour l&apos;instant.</p>
            </Carte>
          )}
        </section>
        <Carte className="mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="etiquette">Votre communauté n&apos;y est pas ?</p>
            <p className="mt-1 text-sm text-encre-2">Envoyez sa candidature, l&apos;IFT l&apos;examinera.</p>
          </div>
          <Link href="/#inscrire-communaute" className="inline-flex min-h-12 items-center rounded-full bg-laterite px-5 font-bold text-white">
            Inscrire ma communauté
          </Link>
        </Carte>
    </>
  );
}
