"use client";

import { useActionState } from "react";
import { poserQuestionImpact, type EtatQuestion } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

const EXEMPLES = ["Combien de femmes sont venues cette année ?", "Quelle communauté a réuni le plus de participants ?", "Quel mois a été le plus actif ?"];

export function QuestionImpact() {
  const [etat, action, enCours] = useActionState(poserQuestionImpact, {} as EtatQuestion);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="mt-6 grid gap-3 rounded-carte bg-surface p-5 shadow-carte">
      <label htmlFor="question-impact" className="font-semibold">Poser une question sur les chiffres</label>
      <div className="flex flex-wrap gap-2">
        <input
          id="question-impact"
          name="question"
          maxLength={300}
          defaultValue={etat.question}
          placeholder={EXEMPLES[0]}
          className="min-h-12 min-w-0 flex-1 rounded-xl border-[1.5px] border-trait bg-surface px-3.5 text-[15px]"
        />
        <button type="submit" disabled={enCours} className="min-h-12 rounded-full bg-bloc px-5 font-bold text-sur-bloc disabled:opacity-60">
          {enCours ? "Recherche…" : "Demander"}
        </button>
      </div>
      <p className="text-xs text-encre-2">Exemples : {EXEMPLES.join(" · ")}</p>
      {etat.reponse && (
        <div role="status" className="rounded-xl bg-ift-doux p-4">
          <p className="text-sm leading-relaxed">{etat.reponse}</p>
          <p className="mt-1 text-xs text-encre-2">Réponse de l&apos;IA, calculée sur les chiffres du portail : vérifie-la avant de la citer.</p>
        </div>
      )}
      {etat.erreur && <p role="alert" className="text-sm font-semibold text-danger">{etat.erreur}</p>}
    </form>
  );
}
