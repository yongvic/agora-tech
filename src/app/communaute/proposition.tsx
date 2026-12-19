"use client";

import { BoutonAttente } from "@/components/bouton-attente";
import { repondreProposition } from "../partenaire/actions";

// Réponse à une proposition de soutien (décision D8) : accepter partage l'email de contact de la communauté avec
// le partenaire, sans retour possible ; la conséquence est dite avant l'appui. Décliner reste un appui simple.
export function PropositionSoutien({ id, partenaire }: { id: string; partenaire: string }) {
  return (
    <div className="mt-3 grid gap-2">
      <details className="group">
        <summary className="inline-flex min-h-12 cursor-pointer list-none items-center rounded-full bg-laterite px-5 text-base font-bold text-white [&::-webkit-details-marker]:hidden">
          Accepter…
        </summary>
        <form action={repondreProposition} className="mt-2 grid gap-2 rounded-xl bg-laterite-doux p-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="reponse" value="accepter" />
          <p className="text-base">
            {partenaire} recevra par email le nom et l&apos;email de contact de ta communauté, et tu recevras les siens. Cet échange ne peut pas être annulé.
          </p>
          <BoutonAttente enCours="Envoi…" className="min-h-12 justify-self-start rounded-full bg-laterite px-5 text-base font-bold text-white">
            Accepter et échanger nos emails
          </BoutonAttente>
        </form>
      </details>
      <form action={repondreProposition}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="reponse" value="decliner" />
        <BoutonAttente enCours="Envoi…" className="min-h-12 rounded-full border-[1.5px] border-trait px-5 text-base font-bold">
          Décliner
        </BoutonAttente>
      </form>
    </div>
  );
}
