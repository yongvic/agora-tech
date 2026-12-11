"use client";

import { useState } from "react";
import { COMPTES_DEMO } from "@/lib/demo";

const MOT_DE_PASSE_DEMO = "agora-demo-2026";

// Site de démonstration : un appui remplit le formulaire de connexion avec un compte de test.
export function ComptesDemo() {
  const [choisi, setChoisi] = useState<string | null>(null);
  const remplir = (email: string) => {
    // Le formulaire qui contient le champ email (et non le premier formulaire de la page).
    const champEmail = document.querySelector<HTMLInputElement>('input[name="email"]');
    const form = champEmail?.form;
    const champMdp = form?.querySelector<HTMLInputElement>('input[name="motDePasse"]');
    if (!champEmail || !champMdp) return;
    champEmail.value = email;
    champMdp.value = MOT_DE_PASSE_DEMO;
    setChoisi(email);
    form?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus();
  };
  return (
    <section aria-labelledby="titre-comptes-demo" className="mb-6 rounded-2xl border-[1.5px] border-dashed border-laterite/60 bg-laterite/5 p-4">
      <h2 id="titre-comptes-demo" className="font-semibold">
        Comptes de démonstration
      </h2>
      <p className="mt-0.5 text-sm text-encre-2">Choisis un rôle : le formulaire se remplit, il reste à appuyer sur « Se connecter ».</p>
      <div className="mt-3 grid gap-2">
        {COMPTES_DEMO.map((c) => (
          <button
            key={c.email}
            type="button"
            onClick={() => remplir(c.email)}
            aria-pressed={choisi === c.email}
            className="bouton-anime flex min-h-12 items-center justify-between gap-3 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-left aria-pressed:border-laterite"
          >
            <span className="min-w-0">
              <b className="block text-sm">{c.qui}</b>
              <span className="block truncate text-xs text-encre-2">{c.detail}</span>
            </span>
            <span aria-hidden className="text-sm font-bold text-lien">
              {choisi === c.email ? "✓" : "→"}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
