import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { LIBELLE_ROLE, ROLES, estRole } from "@/lib/roles";
import { exigerRole } from "@/lib/session";
import { changerRole, supprimerCompte } from "../actions";

export const metadata: Metadata = { title: "Comptes · Admin" };

const dateCourte = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

// A-01 bis Comptes (refonte UX du 19/12, D12) : rôles et suppressions, sortis de l'accueil admin pour que les noms
// et emails de tout le monde ne s'affichent pas à chaque ouverture de l'espace, écran tourné vers un bureau ouvert.
export default function Comptes({ searchParams }: PageProps<"/admin/comptes">) {
  return (
    <Suspense fallback={<Chargement lignes={4} />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/comptes">, "searchParams">) {
  const { user: admin } = await exigerRole("admin_ift");
  const sp = await searchParams;
  const message = typeof sp.message === "string" ? sp.message.slice(0, 300) : null;
  const recherche = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const [comptes, total] = await Promise.all([
    db.user.findMany({
      // Les comptes anonymisés ne sont plus listés ; la recherche porte sur le nom ou l'email.
      where: {
        email: { not: { endsWith: "@agora.invalid" } },
        ...(recherche ? { OR: [{ name: { contains: recherche, mode: "insensitive" as const } }, { email: { contains: recherche, mode: "insensitive" as const } }] } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    }),
    // Le total porte sur toute la base, pas seulement sur les 100 comptes affichés.
    db.user.count(),
  ]);
  return (
    <>
      {message && (
        <p role="status" className="mb-4 rounded-xl bg-ift-doux px-3.5 py-2.5 text-base font-semibold">
          {message}
        </p>
      )}
      <h1 className="titre text-3xl">
        <em>Comptes</em>
      </h1>
      <Carte className="mt-6 overflow-x-auto">
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="sr-only">Liste des comptes</h2>
          <span className="etiquette">
            {total} au total{total > comptes.length ? ` · ${comptes.length} ${recherche ? "trouvés" : "plus récents affichés"}` : ""}
          </span>
        </div>
        <form className="flex flex-wrap items-end gap-2 px-4 pb-3" role="search">
          <label htmlFor="recherche-compte" className="grid flex-1 gap-1">
            <span className="libelle">Chercher par nom ou email</span>
            <input id="recherche-compte" name="q" defaultValue={recherche} className="min-h-11 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-base" />
          </label>
          <button type="submit" className="min-h-11 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
            Chercher
          </button>
        </form>
        {comptes.length === 0 && (
          <p role="status" className="px-4 pb-4 text-base text-encre-2">
            {recherche ? `Aucun compte ne correspond à « ${recherche} ». Vérifiez l'orthographe, ou cherchez une partie de l'email.` : "Aucun compte pour l'instant."}
          </p>
        )}
        {/* Téléphone : une fiche par compte au lieu d'un tableau à faire défiler de côté. */}
        <table className={"w-full text-sm sm:min-w-[640px] " + (comptes.length === 0 ? "hidden" : "")}>
          <thead className="max-sm:sr-only">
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
              <tr key={c.id} className="border-t border-trait max-sm:grid max-sm:gap-1 max-sm:py-3">
                <td className="px-4 py-2.5 max-sm:py-0.5 font-semibold">{c.name}</td>
                <td className="px-4 py-2.5 max-sm:py-0.5 text-encre-2">{c.email}</td>
                <td className="px-4 py-2.5 max-sm:py-0.5 font-mono text-xs">{dateCourte.format(c.createdAt)}</td>
                <td className="px-4 py-2.5 max-sm:py-0.5">
                  {c.id === admin.id ? (
                    <span className="etiquette">{LIBELLE_ROLE.admin_ift} (vous)</span>
                  ) : (
                    <form action={changerRole} className="flex items-center gap-2 max-sm:flex-wrap">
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
                      <button type="submit" className="min-h-11 rounded-full bg-bloc px-3 text-sm font-bold text-sur-bloc">
                        Enregistrer
                      </button>
                    </form>
                  )}
                </td>
                <td className="px-4 py-2.5 max-sm:py-0.5">
                  {c.id !== admin.id && (
                    <details>
                      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold text-danger">Supprimer</summary>
                      <form action={supprimerCompte} className="mt-2 grid gap-1.5">
                        <input type="hidden" name="userId" value={c.id} />
                        <p className="max-w-56 text-sm text-encre-2">Nom, email, téléphone, connexions et attestations effacés ; présences gardées sans nom.</p>
                        <button type="submit" className="min-h-11 rounded-full bg-danger px-3 text-sm font-bold text-white">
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
