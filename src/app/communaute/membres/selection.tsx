"use client";

import { useEffect, useState } from "react";
import { BoutonAttente } from "@/components/bouton-attente";

// Barre des actions groupées : « Tout cocher », nombre de cases cochées, et les boutons Accepter / Refuser,
// actifs seulement quand au moins une demande est cochée (pas d'envoi qui ne ferait rien).
export function ActionsGroupees({ formId }: { formId: string }) {
  const [n, setN] = useState(0);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const cases = () => [...form.querySelectorAll<HTMLInputElement>('input[name="userId"]')];
    const compter = () => {
      setN(cases().filter((c) => c.checked).length);
      setTotal(cases().length);
    };
    compter();
    // Recompte aussi après la remise à zéro du formulaire (React la fait après l'envoi ; l'événement « reset »
    // part avant que les cases ne soient décochées, d'où le délai) et quand la liste change.
    const apresReset = () => setTimeout(compter, 0);
    const observateur = new MutationObserver(compter);
    observateur.observe(form, { childList: true, subtree: true });
    form.addEventListener("change", compter);
    form.addEventListener("reset", apresReset);
    return () => {
      observateur.disconnect();
      form.removeEventListener("change", compter);
      form.removeEventListener("reset", apresReset);
    };
  }, [formId]);

  const toutCocher = (valeur: boolean) => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    form?.querySelectorAll<HTMLInputElement>('input[name="userId"]').forEach((c) => (c.checked = valeur));
    form?.dispatchEvent(new Event("change"));
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-carte bg-surface p-3 shadow-carte">
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm font-semibold">
        <input type="checkbox" checked={total > 0 && n === total} onChange={(e) => toutCocher(e.target.checked)} className="h-5 w-5 accent-[var(--color-laterite)]" />
        Tout cocher
      </label>
      <span role="status" className="text-sm text-encre-2">
        {n === 0 ? "Aucune demande cochée" : `${n} demande${n > 1 ? "s" : ""} cochée${n > 1 ? "s" : ""}`}
      </span>
      <span className="ml-auto flex flex-wrap gap-2">
        <BoutonAttente name="decision" value="membre" disabled={n === 0} enCours="Acceptation…" className="min-h-11 rounded-full bg-laterite px-4 text-sm font-bold text-white">
          Accepter la sélection
        </BoutonAttente>
        <BoutonAttente name="decision" value="refusee" disabled={n === 0} enCours="Refus…" className="min-h-11 rounded-full border-[1.5px] border-encre-2 px-4 text-sm font-bold">
          Refuser
        </BoutonAttente>
      </span>
    </div>
  );
}
