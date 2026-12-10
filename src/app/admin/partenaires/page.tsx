import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { deciderPartenaire } from "../../partenaire/actions";

export const metadata: Metadata = { title: "Partenaires · Admin" };

const STATUT: Record<string, string> = { candidature: "Candidature", valide: "Validé", refuse: "Refusé" };

// Comptes partenaires validés par l'IFT (série 6). Les mises en relation, elles, ne sont pas visibles ici.
export default function PageAdminPartenaires() {
  return (
    <>
      <p className="etiquette">Écosystème</p>
      <h1 className="titre mt-1 text-3xl">
        <em>Partenaires</em>
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const liste = await db.partenaire.findMany({
    orderBy: [{ statut: "asc" }, { createdAt: "desc" }],
    select: { id: true, nom: true, secteur: true, siteWeb: true, description: true, statut: true, user: { select: { name: true, email: true } } },
  });
  if (liste.length === 0) return <Carte className="mt-6 p-6 text-sm text-encre-2">Aucune candidature de partenaire pour l&apos;instant.</Carte>;
  return (
    <div className="mt-6 grid gap-3">
      {liste.map((p) => (
        <Carte key={p.id} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <b className="text-lg">{p.nom}</b> <span className="text-sm text-encre-2">· {p.secteur}</span>
              <span className="block text-sm text-encre-2">
                {p.user.name}, {p.user.email}
                {p.siteWeb && (
                  <>
                    {" "}·{" "}
                    <a href={p.siteWeb} target="_blank" rel="noopener noreferrer nofollow" className="underline">
                      site
                    </a>
                  </>
                )}
              </span>
            </div>
            <span className="etiquette">{STATUT[p.statut]}</span>
          </div>
          <p className="mt-2 text-sm whitespace-pre-line">{p.description}</p>
          <div className="mt-3 flex gap-2">
            {p.statut !== "valide" && (
              <form action={deciderPartenaire}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="decision" value="valider" />
                <button type="submit" className="min-h-10 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
                  Valider
                </button>
              </form>
            )}
            {p.statut !== "refuse" && (
              <form action={deciderPartenaire}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="decision" value="refuser" />
                <button type="submit" className="min-h-10 rounded-full border-[1.5px] border-trait px-4 text-sm font-bold">
                  {p.statut === "valide" ? "Retirer l'accès" : "Refuser"}
                </button>
              </form>
            )}
          </div>
        </Carte>
      ))}
    </div>
  );
}
