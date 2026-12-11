import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { lireSession } from "@/lib/session";
import { FormulaireCandidature } from "../formulaires";

export const metadata: Metadata = { title: "Devenir partenaire" };

export default function PageDevenirPartenaire() {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-10">
        <p className="etiquette">Entreprises, fondations, écoles</p>
        <h1 className="titre mt-2 text-4xl">
          Devenir <em>partenaire</em>
        </h1>
        <p className="mt-3 text-encre-2">
          Découvrez les communautés tech de Lomé, leurs chiffres et leurs événements, proposez-leur un soutien (financement, salle,
          matériel, intervenants) et publiez vos appels et bourses. Votre compte est validé par l&apos;Institut français du Togo.
        </p>
        <Suspense fallback={<Chargement />}>
          <Contenu />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu() {
  const session = await lireSession();
  if (!session) redirect("/connexion?suite=/partenaire/devenir");
  const p = await db.partenaire.findUnique({ where: { userId: session.user.id }, select: { nom: true, statut: true } });
  if (p?.statut === "valide") redirect("/partenaire");
  return (
    <Carte className="mt-6 p-5">
      {p?.statut === "candidature" ? (
        <p className="text-sm">La candidature de {p.nom} est en cours d&apos;examen par l&apos;IFT. Vous recevrez la réponse par email.</p>
      ) : (
        <>
          {p?.statut === "refuse" && <p className="mb-4 text-sm text-encre-2">Votre précédente candidature n&apos;a pas été retenue. Vous pouvez en envoyer une nouvelle.</p>}
          <FormulaireCandidature />
        </>
      )}
    </Carte>
  );
}
