import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { conventionsAEcheance } from "@/lib/conventions";
import { maintenantMs } from "@/lib/evenements";

export const metadata: Metadata = { title: "Admin" };

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

// A-01 Accueil admin : ce qui attend une décision. Les comptes ont leur page (/admin/comptes).
export default function AccueilAdmin({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Chargement lignes={4} />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  const { user: admin } = await exigerRole("admin_ift");
  const sp = await searchParams;
  const message = typeof sp.message === "string" ? sp.message.slice(0, 300) : null;
  const [total, avisRecents, aEcheance, demandes, candidatures, partenaires, echecs] = await Promise.all([
    db.user.count(),
    // Avis publiés ces 7 derniers jours, à relire (en attendant le tri automatique par l'IA).
    db.avis.count({ where: { masque: false, commentaire: { not: null }, createdAt: { gte: new Date(maintenantMs() - 7 * 86_400_000) } } }),
    conventionsAEcheance(maintenantMs()),
    db.demandeSalle.count({ where: { statut: "en_attente" } }),
    db.communaute.count({ where: { statut: "candidature" } }),
    db.partenaire.count({ where: { statut: "candidature" } }),
    db.fileMessage.count({ where: { statut: "echec", canal: "email" } }),
  ]);
  // File de travail de l'IFT : ce qui attend une décision, en premier sur l'accueil.
  const aTraiter = [
    { n: demandes, libelle: (n: number) => `demande${n > 1 ? "s" : ""} de salle en attente`, href: "/admin/demandes" },
    { n: candidatures, libelle: (n: number) => `candidature${n > 1 ? "s" : ""} de communauté`, href: "/admin/communautes" },
    { n: partenaires, libelle: (n: number) => `candidature${n > 1 ? "s" : ""} de partenaire`, href: "/admin/partenaires" },
    { n: echecs, libelle: (n: number) => `email${n > 1 ? "s" : ""} en échec`, href: "/admin/canaux" },
  ].filter((t) => t.n > 0);

  return (
    <>
      {message && (
        <p role="status" className="mb-4 rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          {message}
        </p>
      )}
      <h1 className="titre text-3xl">
        À <em>faire</em>
      </h1>
      <p className="mt-1 text-sm text-encre-2">
        Bonjour {admin.name.split(" ")[0]} · {dateCourte.format(new Date())}
      </p>
      <section aria-labelledby="titre-a-traiter" className="mt-6">
        <h2 id="titre-a-traiter" className="sr-only">Décisions en attente</h2>
        {aTraiter.length === 0 ? (
          <p className="rounded-carte bg-surface p-4 text-sm text-encre-2 shadow-carte">Rien n&apos;attend de décision pour l&apos;instant.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {aTraiter.map((t) => (
              <Link key={t.href} href={t.href} className="flex min-h-16 items-center justify-between gap-3 rounded-carte bg-laterite-doux p-4 shadow-carte">
                <span>
                  <b className="font-titre text-2xl font-extrabold">{t.n}</b> {t.libelle(t.n)}
                </span>
                <span className="text-sm font-bold text-lien">Traiter →</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      {aEcheance > 0 && (
        <Link href="/admin/conventions" className="mt-6 flex items-center justify-between gap-3 rounded-carte bg-alerte-doux p-4 shadow-carte">
          <span>
            <b className="font-titre text-2xl font-extrabold">{aEcheance}</b> convention{aEcheance > 1 ? "s" : ""} à renouveler ou expirée{aEcheance > 1 ? "s" : ""}
          </span>
          <span className="text-sm font-bold text-laterite">Voir →</span>
        </Link>
      )}
      {avisRecents > 0 && (
        <Link href="/admin/moderation" className="mt-6 flex items-center justify-between gap-3 rounded-carte bg-bloc p-4 text-sur-bloc shadow-carte">
          <span>
            <b className="font-titre text-2xl font-extrabold">{avisRecents}</b> avis publié{avisRecents > 1 ? "s" : ""} ces 7 derniers jours
          </span>
          <span className="text-sm font-bold text-laterite-vif">Relire →</span>
        </Link>
      )}

      {/* Les noms et emails de tous les comptes ne s'affichent plus sur l'accueil, ouvert devant d'autres (D12). */}
      <Link href="/admin/comptes" className="mt-6 flex min-h-12 items-center justify-between gap-3 rounded-carte bg-surface p-4 shadow-carte">
        <span>
          <b className="font-titre text-2xl font-extrabold">{total}</b> compte{total > 1 ? "s" : ""} : rôles et suppressions
        </span>
        <span className="text-sm font-bold text-lien">Gérer →</span>
      </Link>
    </>
  );
}
