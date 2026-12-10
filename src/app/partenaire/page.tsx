import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace, EtatVide } from "@/components/espace";
import { exigerRole } from "@/lib/session";

export const metadata: Metadata = { title: "Espace partenaire" };

// S-01 Espace partenaire / sponsor.
export default function EspacePartenaire() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role } = await exigerRole("partenaire", "admin_ift");
  return (
    <CoquilleEspace nom={user.name} role={role} titre={<>Espace <em>partenaire</em></>}>
      <EtatVide etiquette="Bientôt">L&apos;exploration des communautés et les propositions de soutien arrivent à l&apos;étape 9.</EtatVide>
    </CoquilleEspace>
  );
}
