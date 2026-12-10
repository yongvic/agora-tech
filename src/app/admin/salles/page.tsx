import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { basculerSalle } from "./actions";
import { FormulaireSalle } from "./formulaire-salle";

export const metadata: Metadata = { title: "Salles · Admin" };

// Catalogue des salles de l'IFT : la liste proposée aux communautés dans leurs demandes.
export default function PageSalles() {
  return (
    <>
      <p className="etiquette">Lieux</p>
      <h1 className="titre mt-1 text-3xl">
        Les <em>salles</em>
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const salles = await db.salle.findMany({ orderBy: [{ active: "desc" }, { nom: "asc" }] });
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_360px] lg:items-start">
      <div className="grid gap-3">
        {salles.length === 0 && (
          <Carte className="p-5">
            <p className="text-sm text-encre-2">Aucune salle. Ajoutez les salles de l&apos;IFT pour que les communautés puissent les réserver.</p>
          </Carte>
        )}
        {salles.map((s) => (
          <Carte key={s.id} className={`p-5 ${s.active ? "" : "opacity-60"}`}>
            <details>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <div>
                  <h2 className="font-titre text-xl font-bold uppercase">{s.nom}</h2>
                  <p className="etiquette">
                    {s.capacite} places{s.equipements.length > 0 ? ` · ${s.equipements.join(" · ")}` : ""}
                    {s.active ? "" : " · désactivée"}
                  </p>
                </div>
                <span className="text-sm font-bold text-lien">Modifier</span>
              </summary>
              <div className="mt-4 grid gap-3 border-t border-trait pt-4">
                <FormulaireSalle salle={s} />
                <form action={basculerSalle}>
                  <input type="hidden" name="id" value={s.id} />
                  <button type="submit" className="min-h-10 rounded-full px-1 text-sm font-bold text-encre-2">
                    {s.active ? "Désactiver (n'est plus proposée aux communautés)" : "Réactiver"}
                  </button>
                </form>
              </div>
            </details>
          </Carte>
        ))}
      </div>
      <Carte className="p-5">
        <h2 className="titre mb-4 text-lg">
          Ajouter une <em>salle</em>
        </h2>
        <FormulaireSalle />
      </Carte>
    </div>
  );
}
