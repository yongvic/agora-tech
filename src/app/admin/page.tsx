import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { LIBELLE_ROLE, ROLES, estRole } from "@/lib/roles";
import { exigerRole } from "@/lib/session";
import { conventionsAEcheance } from "@/lib/conventions";
import { maintenantMs } from "@/lib/evenements";
import { changerRole, supprimerCompte } from "./actions";

export const metadata: Metadata = { title: "Admin" };

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

// A-01 (socle) : en attendant les demandes de salle, l'admin gère les comptes et leurs rôles.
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
  const recherche = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const comptes = await db.user.findMany({
    // Les comptes anonymisés ne sont plus listés ; la recherche porte sur le nom ou l'email.
    where: {
      email: { not: { endsWith: "@agora.invalid" } },
      ...(recherche ? { OR: [{ name: { contains: recherche, mode: "insensitive" as const } }, { email: { contains: recherche, mode: "insensitive" as const } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });
  // Les compteurs portent sur toute la base, pas seulement sur les 100 comptes affichés.
  const [groupes, total, avisRecents, aEcheance, demandes, candidatures, partenaires, echecs] = await Promise.all([
    db.user.groupBy({ by: ["role"], _count: { _all: true } }),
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
  const parRole = Object.fromEntries(ROLES.map((r) => [r, groupes.find((g) => g.role === r)?._count._all ?? 0]));

  return (
    <>
      {message && (
        <p role="status" className="mb-4 rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          {message}
        </p>
      )}
      <p className="etiquette">{dateCourte.format(new Date())}</p>
      <h1 className="titre mt-1 text-3xl">
        Bonjour <em>{admin.name.split(" ")[0]}</em>
      </h1>

      <section aria-labelledby="titre-a-traiter" className="mt-6">
        <h2 id="titre-a-traiter" className="sr-only">À traiter</h2>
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
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {ROLES.map((r) => (
          <Carte key={r} className="p-4">
            <b className="block font-titre text-3xl font-extrabold">{parRole[r]}</b>
            <span className="text-sm text-encre-2">{LIBELLE_ROLE[r]}</span>
          </Carte>
        ))}
      </div>

      <Carte className="mt-6 overflow-x-auto">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="titre text-lg">Comptes</h2>
          <span className="etiquette">
            {total} au total{total > comptes.length ? ` · ${comptes.length} ${recherche ? "trouvés" : "plus récents affichés"}` : ""}
          </span>
        </div>
        <form className="flex gap-2 px-4 pb-3" role="search">
          <label htmlFor="recherche-compte" className="sr-only">
            Chercher un compte
          </label>
          <input id="recherche-compte" name="q" defaultValue={recherche} placeholder="Nom ou email" className="min-h-11 flex-1 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-sm" />
          <button type="submit" className="min-h-11 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
            Chercher
          </button>
        </form>
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left">
              <th className="etiquette px-4 py-2">Nom</th>
              <th className="etiquette px-4 py-2">Email</th>
              <th className="etiquette px-4 py-2">Inscrit le</th>
              <th className="etiquette px-4 py-2">Rôle</th>
              <th className="etiquette px-4 py-2">Données</th>
            </tr>
          </thead>
          <tbody>
            {comptes.map((c) => (
              <tr key={c.id} className="border-t border-trait">
                <td className="px-4 py-2.5 font-semibold">{c.name}</td>
                <td className="px-4 py-2.5 text-encre-2">{c.email}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{dateCourte.format(c.createdAt)}</td>
                <td className="px-4 py-2.5">
                  {c.id === admin.id ? (
                    <span className="etiquette">{LIBELLE_ROLE.admin_ift} (vous)</span>
                  ) : (
                    <form action={changerRole} className="flex items-center gap-2">
                      <input type="hidden" name="userId" value={c.id} />
                      <label className="sr-only" htmlFor={`role-${c.id}`}>
                        Rôle de {c.name}
                      </label>
                      <select
                        id={`role-${c.id}`}
                        name="role"
                        defaultValue={estRole(c.role) ? c.role : "participant"}
                        className="min-h-11 rounded-lg border-[1.5px] border-trait bg-surface px-2"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {LIBELLE_ROLE[r]}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="min-h-11 rounded-full bg-bloc px-3 text-xs font-bold text-sur-bloc">
                        Enregistrer
                      </button>
                    </form>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {c.id !== admin.id && (
                    <details>
                      <summary className="cursor-pointer text-xs font-bold text-danger">Supprimer</summary>
                      <form action={supprimerCompte} className="mt-2 grid gap-1.5">
                        <input type="hidden" name="userId" value={c.id} />
                        <p className="max-w-56 text-xs text-encre-2">Nom, email, téléphone, connexions et attestations effacés ; présences gardées sans nom.</p>
                        <button type="submit" className="min-h-11 rounded-full bg-danger px-3 text-xs font-bold text-white">
                          Confirmer la suppression
                        </button>
                      </form>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Carte>
    </>
  );
}
