import type { Metadata } from "next";
import { FormulaireMotDePasseOublie } from "../formulaires";

export const metadata: Metadata = { title: "Mot de passe oublié", robots: { index: false } };

// Mot de passe oublié, et premier mot de passe des passeports créés à l'entrée d'un événement.
export default function PageMotDePasseOublie() {
  return (
    <>
      <p className="etiquette">Passeport Agora Tech</p>
      <h1 className="titre mt-2 text-4xl">
        Mot de passe <em>oublié</em>
      </h1>
      <p className="mt-2 mb-7 text-sm text-encre-2">
        Indique l&apos;email de ton passeport : tu recevras un lien pour choisir un mot de passe. C&apos;est aussi le chemin si ton
        passeport a été créé à l&apos;entrée d&apos;un événement.
      </p>
      <FormulaireMotDePasseOublie />
    </>
  );
}
