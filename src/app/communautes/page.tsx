import type { Metadata } from "next";
import Link from "next/link";
import { GrilleCommunautes } from "@/components/communautes";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { listerCommunautesPubliques } from "@/lib/communautes";
import { db } from "@/lib/db";
import { maintenantMs } from "@/lib/evenements";

export const metadata: Metadata = {
  title: "Communautés",
  description: "Les communautés tech de Lomé partenaires de l'Institut français du Togo.",
};

// P-03 Annuaire des communautés (données en cache, mises à jour à chaque validation).
export default async function AnnuaireCommunautes() {
  const maintenant = new Date(maintenantMs());
  const finSemaine = new Date(maintenant);
  finSemaine.setUTCDate(maintenant.getUTCDate() + (7 - (maintenant.getUTCDay() || 7)));
  finSemaine.setUTCHours(23, 59, 59, 999);
  const [communautes, evenements] = await Promise.all([
    listerCommunautesPubliques(),
    db.evenement.findMany({ where: { statut: "publie", debut: { gte: maintenant, lte: finSemaine }, communaute: { statut: "validee" } }, orderBy: { debut: "asc" }, select: { slug: true, titre: true, debut: true, communaute: { select: { nom: true, slug: true, couleurAccent: true } } } }),
  ]);
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10 sm:px-10">
        <section className="relative overflow-hidden rounded-[28px] bg-bloc px-6 py-10 text-sur-bloc sm:px-10 sm:py-14">
          <span aria-hidden className="absolute -right-16 -top-20 size-80 rounded-full border-[34px] border-ciel/50" />
          <p className="etiquette !text-white/75">Le réseau · {communautes.length} communautés</p>
          <h1 className="titre relative mt-3 max-w-3xl text-5xl sm:text-7xl">La tech de Lomé<br/><em>se retrouve ici.</em></h1>
          <p className="relative mt-5 max-w-xl text-white/90">Des collectifs pour apprendre, expérimenter et faire grandir les idées numériques au Togo.</p>
          <div className="relative mt-7 flex flex-wrap gap-3"><Link href="#annuaire" className="inline-flex min-h-12 items-center rounded-full bg-white px-5 font-bold text-[#11455F]">Explorer les communautés</Link><Link href="/#inscrire-communaute" className="inline-flex min-h-12 items-center rounded-full border border-white/50 px-5 font-bold text-white">Inscrire ma communauté</Link></div>
        </section>
        <section className="mt-10" aria-labelledby="titre-semaine">
          <div className="mb-4 flex items-end justify-between gap-4"><div><p className="etiquette">À l’affiche</p><h2 id="titre-semaine" className="titre mt-1 text-3xl">Cette semaine à <em>Lomé</em></h2></div><Link href="/agenda" className="text-sm font-bold text-lien">Tout l’agenda →</Link></div>
          {evenements.length ? <div className="grid gap-3 sm:grid-cols-2">{evenements.slice(0, 2).map((e) => <Link key={e.slug} href={`/evenements/${e.slug}`} className="rounded-2xl border-l-4 bg-surface p-4 shadow-carte" style={{ borderColor: e.communaute.couleurAccent ?? "#1E73BE" }}><p className="etiquette">{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(e.debut)}</p><p className="mt-2 font-bold">{e.titre}</p><p className="mt-1 text-sm text-encre-2">{e.communaute.nom}</p></Link>)}</div> : <p className="rounded-2xl bg-surface p-4 text-sm text-encre-2">Aucune rencontre annoncée cette semaine. Découvre les prochains rendez-vous dans l’agenda.</p>}
        </section>
        <div id="annuaire" className="mt-10">
        <div className="mt-8">
          {communautes.length > 0 ? (
            <GrilleCommunautes communautes={communautes} filtres />
          ) : (
            <Carte className="p-6">
              <p className="text-encre-2">Aucune communauté pour l&apos;instant.</p>
            </Carte>
          )}
        </div></div>
        <Carte className="mt-10 flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <p className="etiquette">Votre communauté n&apos;y est pas ?</p>
            <p className="mt-1 text-sm text-encre-2">Envoyez sa candidature, l&apos;IFT l&apos;examinera.</p>
          </div>
          <Link href="/#inscrire-communaute" className="inline-flex min-h-12 items-center rounded-full bg-laterite px-5 font-bold text-white">
            Inscrire ma communauté
          </Link>
        </Carte>
      </main>
      <PiedDePage />
    </>
  );
}
