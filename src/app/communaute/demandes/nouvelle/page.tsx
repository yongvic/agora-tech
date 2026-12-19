import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EtatVide } from "@/components/espace";
import { Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { THEMES } from "@/lib/communautes";
import { FORMATS } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { FormulaireDemande } from "./formulaire";
import { stockageActif } from "@/lib/affiches";
import { iaActive } from "@/lib/ia/gemini";

export const metadata: Metadata = { title: "Nouvelle demande de salle" };

// R-02 Nouvelle demande de salle (affiche facultative lue par l'IA, puis 3 étapes).
export default function NouvelleDemande() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between">
        <Logo />
        <Link href="/communaute" className="text-sm font-bold text-lien">← Ma communauté</Link>
      </div>
      <p className="etiquette mt-8">Demande de salle</p>
      <h1 className="titre mt-1 mb-6 text-4xl">
        Réserver une <em>salle</em>
      </h1>
      <Suspense fallback={<Chargement lignes={3} />}>
        <Contenu />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  const { user } = await exigerRole("responsable", "admin_ift");
  const [communautes, salles] = await Promise.all([
    db.communaute.findMany({
      where: { statut: "validee", responsables: { some: { userId: user.id } } },
      select: { id: true, nom: true },
      orderBy: { nom: "asc" },
    }),
    db.salle.findMany({ where: { active: true }, select: { id: true, nom: true, capacite: true, equipements: true }, orderBy: { nom: "asc" } }),
  ]);
  if (communautes.length === 0) {
    return <EtatVide etiquette="Pas encore possible">Il faut être responsable d&apos;une communauté validée par l&apos;IFT pour réserver une salle.</EtatVide>;
  }
  if (salles.length === 0) {
    return <EtatVide etiquette="Aucune salle disponible">L&apos;IFT n&apos;a pas encore ajouté ses salles. Réessaie bientôt.</EtatVide>;
  }
  return (
    <FormulaireDemande
      communautes={communautes.map((c) => ({ id: c.id, libelle: c.nom }))}
      salles={salles}
      formats={FORMATS}
      themes={THEMES}
      affiches={{ stockage: stockageActif, ia: iaActive }}
      cleBrouillon={`demande-salle:${user.id}`}
    />
  );
}
