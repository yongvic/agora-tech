"use client";

import { startTransition, useEffect, useRef, type FormEvent } from "react";

// Envoie un formulaire à une action serveur (useActionState) SANS que React vide les champs ensuite :
// avec <form action={...}> seul, une erreur de validation effacerait toute la saisie.
// À utiliser AVEC action={...} sur le même formulaire : avant l'hydratation, l'envoi natif reste un POST
// vers l'action serveur (sinon un GET mettrait la saisie, mots de passe compris, dans l'adresse). Le bouton cliqué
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
    // Navigateurs d'avant 2023 (Chrome < 112, Safari < 16.4) : le second argument est ignoré.
    if (bouton instanceof HTMLButtonElement && bouton.name && !donnees.has(bouton.name)) donnees.append(bouton.name, bouton.value);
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
