import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JaugePlaces } from "@/components/evenements";
import { BoutonPilule, Carte, Champ, ChoixThemes, LienPilule, MessageErreur, MessageSucces, Monogramme, ZoneTexte } from "@/components/ui";

export const metadata: Metadata = { title: "Composants (développement)", robots: { index: false, follow: false } };

// Page de référence des composants partagés (refonte UX du 19/12, docs/refonte-ux/05-systeme-visuel.md).
// En développement seulement : introuvable en production. Avant de créer un bouton, un champ ou un message,
// regarder ici s'il existe déjà ; un écran nouveau se compose de ces pièces, avec les jetons de globals.css.
export default function Composants() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-8 px-5 py-8">
      <header>
        <p className="etiquette">Développement</p>
        <h1 className="titre mt-1 text-4xl">
          Les <em>composants</em>
        </h1>
        <p className="mt-2 text-base text-encre-2">
          Seuils : cibles de 48 px (56 px pour un geste répété), texte qui sert à décider à 16 px, contraste 4,5:1, aucune couleur seule
          pour dire un état.
        </p>
      </header>

      <Section titre="Textes">
        <h2 className="titre text-3xl">
          Titre de page <em>accent</em>
        </h2>
        <p className="etiquette">Étiquette : repère court (catégorie, numéro), jamais une phrase</p>
        <p className="libelle">Libellé de champ</p>
        <p className="text-base">Texte courant et texte qui sert à décider : 16 px.</p>
        <p className="text-sm text-encre-2">Aide et métadonnées : 14 px, encre secondaire.</p>
      </Section>

      <Section titre="Actions">
        <div className="flex flex-wrap gap-3">
          <BoutonPilule type="button">Action principale</BoutonPilule>
          <LienPilule href="/dev/composants">Lien principal</LienPilule>
          <LienPilule href="/dev/composants" variante="contour">
            Lien secondaire
          </LienPilule>
          <button type="button" className="min-h-12 rounded-full border-[1.5px] border-trait px-5 text-base font-bold">
            Bouton secondaire
          </button>
          <button type="button" disabled className="min-h-12 rounded-full bg-laterite px-5 text-base font-bold text-white disabled:opacity-60">
            Envoi…
          </button>
        </div>
        <p className="text-sm text-encre-2">
          Un bouton désactivé dit pourquoi, à côté. Une action irréversible se confirme sur place (pas de fenêtre sur une fenêtre) ; une action
          réversible ne demande pas « Êtes-vous sûr ? ».
        </p>
      </Section>

      <Section titre="Champs">
        <form className="grid gap-4" action="#">
          <Champ label="Titre" name="titre-exemple" aide="Aide sous le champ, toujours visible." />
          <Champ label="Email" name="email-exemple" defaultValue="pas-un-email" erreur="Saisis un email valide, par exemple awa@exemple.tg." />
          <ZoneTexte label="Description" name="description-exemple" rows={3} />
          <ChoixThemes themes={["Cloud", "Data", "Mobile"]} coches={["Data"]} />
        </form>
      </Section>

      <Section titre="Messages">
        <MessageErreur>Ce qui n&apos;a pas marché, et quoi faire. Rien n&apos;a été enregistré.</MessageErreur>
        <MessageSucces>Ce qui est fait, dit au passé. Reste visible tant que l&apos;écran ne change pas.</MessageSucces>
        <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-3 text-base">
          Information de contexte (pourquoi on est ici, brouillon repris…).
        </p>
      </Section>

      <Section titre="Places">
        <JaugePlaces grand capacite={30} inscrits={18} />
        <JaugePlaces capacite={30} inscrits={27} />
        <JaugePlaces capacite={30} inscrits={30} />
        <JaugePlaces capacite={30} inscrits={30} ferme />
      </Section>

      <Section titre="Identité">
        <div className="flex items-center gap-3">
          <Monogramme texte="GL" />
          <Monogramme texte="FC" taille="lg" />
        </div>
      </Section>
    </main>
  );
}

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <Carte className="grid gap-4 p-5">
      <h2 className="titre text-xl">{titre}</h2>
      {children}
    </Carte>
  );
}
