"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Erreur inattendue dans une page : jamais de message technique. On dit ce qui s'est passé,
// on propose de réessayer, et on donne toujours une sortie (accueil, mon espace).
export default function ErreurPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [horsLigne, setHorsLigne] = useState(false);
  useEffect(() => {
    console.error(error);
    const t = setTimeout(() => setHorsLigne(!navigator.onLine), 0);
    return () => clearTimeout(t);
  }, [error]);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16">
      <p className="etiquette">{horsLigne ? "Pas de réseau" : "Un problème est survenu"}</p>
      <h1 className="titre mt-2 text-4xl">
        {horsLigne ? (
          <>
            Connexion <em>perdue</em>
          </>
        ) : (
          <>
            Cette page n&apos;a pas pu <em>s&apos;afficher</em>
          </>
        )}
      </h1>
      <p className="mt-3 text-encre-2">
        {horsLigne
          ? "Ton téléphone n'a plus de réseau. Rien n'est perdu : réessaie quand la connexion revient."
          : "Ce n'est pas de ta faute. Réessaie dans un instant ; si le problème continue, préviens l'Institut français du Togo."}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="inline-flex min-h-12 items-center rounded-full bg-laterite px-6 font-bold text-white">
          Réessayer
        </button>
        <Link href="/" className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-trait px-6 font-bold">
          Retour à l&apos;accueil
        </Link>
      </div>
      {error.digest && <p className="mt-6 font-mono text-xs text-encre-2">Référence à donner à l&apos;IFT : {error.digest}</p>}
    </main>
  );
}
