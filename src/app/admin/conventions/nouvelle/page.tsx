import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { FormulaireConvention } from "../formulaires";

export const metadata: Metadata = { title: "Nouvelle convention · Admin" };

// A-07 Nouvelle convention (saisie manuelle ; la lecture du PDF par l'IA viendra avec Gemini).
export default function PageNouvelleConvention() {
  return (
    <>
      <Link href="/admin/conventions" className="etiquette">
        ← Conventions
      </Link>
      <h1 className="titre mt-2 text-3xl">
        Nouvelle <em>convention</em>
      </h1>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const communautes = await db.communaute.findMany({ where: { statut: { in: ["validee", "suspendue"] } }, orderBy: { nom: "asc" }, select: { id: true, nom: true } });
  return <FormulaireConvention communautes={communautes} />;
}
