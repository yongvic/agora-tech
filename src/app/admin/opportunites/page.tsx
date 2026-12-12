import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { THEMES } from "@/lib/communautes";
import { db } from "@/lib/db";
import { TYPES_OPPORTUNITE, type TypeOpportunite } from "@/lib/opportunites";
import { exigerRole } from "@/lib/session";
import { retirerOpportunite } from "../../opportunites/actions";
import { FormulaireOpportunite } from "../../opportunites/formulaire";

export const metadata: Metadata = { title: "Opportunités · Admin" };

const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// A-11 Opportunités.
export default function PageAdminOpportunites() {
  return (
    <>
      <p className="etiquette">Animation</p>
      <h1 className="titre mt-1 text-3xl">
        <em>Opportunités</em>
      </h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Carte className="p-5">
          <h2 className="titre mb-4 text-xl">Publier une opportunité</h2>
          <Suspense fallback={<Chargement />}>
            <Formulaire />
          </Suspense>
        </Carte>
        <Suspense fallback={<Chargement />}>
          <Liste />
        </Suspense>
      </div>
    </>
  );
}

async function Formulaire() {
  await exigerRole("admin_ift");
  const communautes = await db.communaute.findMany({ where: { statut: "validee" }, orderBy: { nom: "asc" }, select: { id: true, nom: true } });
  return <FormulaireOpportunite themes={THEMES} communautes={communautes} />;
}

async function Liste() {
  await exigerRole("admin_ift");
  const liste = await db.opportunite.findMany({
    where: { statut: "publiee" },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, slug: true, titre: true, type: true, dateLimite: true, partenaire: { select: { nom: true } } },
  });
  return (
    <Carte className="content-start p-5">
      <h2 className="titre text-lg">En ligne ({liste.length})</h2>
      <ul className="mt-3 grid gap-3 text-sm">
        {liste.map((o) => (
          <li key={o.id} className="border-t border-trait pt-3">
            <Link href={`/opportunites/${o.slug}`} className="font-semibold">
              {o.titre}
            </Link>
            <span className="block text-xs text-encre-2">
              {TYPES_OPPORTUNITE[o.type as TypeOpportunite]} · {o.partenaire?.nom ?? "IFT"}
              {o.dateLimite ? ` · jusqu'au ${jour.format(o.dateLimite)}` : ""}
            </span>
            <form action={retirerOpportunite} className="mt-1">
              <input type="hidden" name="id" value={o.id} />
              <button type="submit" className="text-xs font-bold text-danger">
                Retirer
              </button>
            </form>
          </li>
        ))}
      </ul>
    </Carte>
  );
}
