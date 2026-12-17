"use client";

import { startTransition, useEffect, useRef, type FormEvent } from "react";

// Envoie un formulaire à une action serveur (useActionState) SANS que React vide les champs ensuite :
// avec <form action={...}>, une erreur de validation effacerait toute la saisie. Le bouton cliqué
// (name/value, ex. publier=oui) est transmis comme lors d'un envoi normal.
export function sansReinitialiser(action: (donnees: FormData) => void) {
  return (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    // Un fichier est encore en cours d'envoi (affiche) : envoyer maintenant le perdrait.
    const enCours = ev.currentTarget.querySelector<HTMLElement>("[data-envoi-en-cours]");
    if (enCours) {
      enCours.scrollIntoView({ behavior: "smooth", block: "center" });
      enCours.querySelector<HTMLElement>("[role=status]")?.focus();
      return;
    }
    const bouton = (ev.nativeEvent as SubmitEvent).submitter;
    const donnees = new FormData(ev.currentTarget, bouton);
    startTransition(() => action(donnees));
  };
}

// Formulaire d'ajout : vidé après chaque succès (et seulement après un succès).
export function useViderApresSucces(etat: { ok?: boolean }) {
  const formulaire = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (etat.ok) formulaire.current?.reset();
  }, [etat]);
  return formulaire;
}
