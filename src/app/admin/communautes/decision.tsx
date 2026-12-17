"use client";

import { useActionState, type ReactNode } from "react";
import { MessageErreur } from "@/components/ui";
import { decider, type EtatDecisionCommunaute } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

// Formulaire d'une décision sur une communauté : affiche le refus du serveur au lieu de ne rien faire.
export function FormulaireDecision({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [etat, action] = useActionState(decider, {} as EtatDecisionCommunaute);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className={className}>
      {etat.message && (
        <div className="mb-2">
          <MessageErreur>{etat.message}</MessageErreur>
        </div>
      )}
      {children}
    </form>
  );
}
