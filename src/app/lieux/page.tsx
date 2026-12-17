import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheTag } from "next/cache";
import { Chargement } from "@/components/chargement";
import { CarteLieu } from "@/components/carte-lieu";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Lieux", description: "Les salles de l'Institut français du Togo qui accueillent les événements tech, et comment venir." };

async function salles() {
  "use cache";
  cacheTag("salles");
  return db.salle.findMany({ where: { active: true }, orderBy: { capacite: "desc" }, select: { id: true, nom: true, capacite: true, equipements: true, description: true } });
}

// Carte des lieux : un seul site (l'IFT à Lomé), plusieurs salles.
export default function PageLieux() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:px-10">
        <p className="etiquette">Comment venir</p>
        <h1 className="titre mt-1 text-4xl">
          Les <em>lieux</em>
        </h1>
        <p className="mt-3 max-w-2xl text-encre-2">
          Tous les événements d&apos;Agora Tech ont lieu à l&apos;Institut français du Togo, à Lomé. Accueil 30 minutes avant le début, sur présentation de ton QR code.
        </p>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <Carte className="p-5">
            <h2 className="titre text-xl">
              Institut français <em>du Togo</em>
            </h2>
            <p className="mt-2 text-sm text-encre-2">Lomé, Togo</p>
            <div className="mt-4">
              <CarteLieu />
            </div>
          </Carte>
          <Suspense fallback={<Chargement />}>
            <ListeSalles />
          </Suspense>
        </div>
      </main>
      <PiedDePage />
    </>
  );
}

async function ListeSalles() {
  const liste = await salles();
  return (
    <section aria-labelledby="titre-salles" className="grid content-start gap-3">
      <h2 id="titre-salles" className="titre text-xl">
        Les <em>salles</em>
      </h2>
      {liste.length === 0 && (
        <Carte className="p-4">
          <p className="text-sm text-encre-2">Les salles seront bientôt listées ici.</p>
        </Carte>
      )}
      {liste.map((s) => (
        <Carte key={s.id} className="p-4">
          <p className="flex items-baseline justify-between gap-3">
            <b className="text-lg">{s.nom}</b>
            <span className="font-mono text-xs font-semibold uppercase text-encre-2">{s.capacite} places</span>
          </p>
          {s.description && <p className="mt-1 text-sm">{s.description}</p>}
          {s.equipements.length > 0 && <p className="etiquette mt-2">{s.equipements.join(" · ")}</p>}
        </Carte>
      ))}
    </section>
  );
}
