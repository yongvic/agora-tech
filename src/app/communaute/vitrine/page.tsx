import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { Traduction } from "@/components/traduction";
import { initiales, THEMES, type Reseaux } from "@/lib/communautes";
import { db } from "@/lib/db";
import { stockageActif } from "@/lib/fichiers";
import { iaActive } from "@/lib/ia/gemini";
import { chargerEspace, LIBELLE_STATUT_COMMUNAUTE } from "../donnees";
import { AucuneCommunaute } from "../elements";
import { FormulaireLogo } from "../formulaire-logo";
import { FormulaireVitrine } from "../formulaire-vitrine";

export const metadata: Metadata = { title: "Page publique · Ma communauté" };

// Page publique de la communauté : logo, présentation (avec aperçu en direct) et version anglaise.
export default function PageVitrine() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role, active } = await chargerEspace();
  const titre = <>Page <em>publique</em></>;
  if (!active) {
    return (
      <CoquilleEspace user={user} role={role} titre={titre}>
        <AucuneCommunaute />
      </CoquilleEspace>
    );
  }
  const c = await db.communaute.findUniqueOrThrow({
    where: { id: active.id },
    select: { id: true, slug: true, nom: true, statut: true, description: true, descriptionEn: true, logo: true, themes: true, siteWeb: true, reseaux: true, modeAdhesion: true, couleurAccent: true },
  });

  return (
    <CoquilleEspace
      user={user}
      role={role}
      communaute
      titre={titre}
      sousTitre={`${LIBELLE_STATUT_COMMUNAUTE[c.statut]}. Le logo et le texte sont ceux de la page publique.`}
      actions={
        c.statut === "validee" ? (
          <Link href={`/communautes/${c.slug}`} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-bold">
            Voir la page publique →
          </Link>
        ) : undefined
      }
    >
      <section aria-labelledby="titre-logo" className="rounded-carte bg-surface p-4 shadow-carte">
        <h2 id="titre-logo" className="libelle mb-2">
          Logo
        </h2>
        <FormulaireLogo communauteId={c.id} initiales={initiales(c.nom)} logo={c.logo} actif={stockageActif} />
      </section>
      <section aria-label="Présentation" className="rounded-carte bg-surface p-4 shadow-carte">
        <FormulaireVitrine c={{ ...c, reseaux: (c.reseaux ?? {}) as Record<string, string> satisfies Reseaux }} themes={THEMES} />
      </section>
      <section aria-label="Version anglaise" className="rounded-carte bg-surface p-4 shadow-carte">
        <Traduction cible="communaute" id={c.id} texteEn={c.descriptionEn} ia={iaActive} />
      </section>
    </CoquilleEspace>
  );
}
