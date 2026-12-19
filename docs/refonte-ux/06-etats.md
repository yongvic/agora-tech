# 6. États

Règle : chaque état dit ce qui se passe et quoi faire, avec un mot (pas une couleur seule), à la place réservée (rien ne saute sous le doigt).

## Check-in (écran étalon, lot 1)

| État | Ce que voit la personne | Ce qu'elle peut faire | Preuve |
|---|---|---|---|
| Liste en téléchargement | « Chargement de la liste… » | attendre, ou chercher dès que la liste arrive | Vu |
| Lente (plus de 3 s) | « La liste met du temps à arriver… » | continuer d'attendre | Lu |
| Serveur en panne | message + « Réessayer maintenant », nouvel essai seul toutes les 15 s | réessayer | Vu (panne de la base de démo) |
| Session expirée | « Me reconnecter », retour au check-in après connexion | se reconnecter sans perdre la file | Lu |
| Hors ligne | « Hors ligne · N présences gardées sur ce téléphone » | continuer : les entrées partent au retour du réseau | Lu (pas de vrai réseau coupé) |
| Trop tôt (plus de 3 h avant) | « Refusé · Trop tôt pour valider une entrée … à partir de 15 h 00. Rien n'a été enregistré. » | attendre l'heure | Vu |
| Entrée validée / déjà entrée / à vérifier / refusé | pictogramme + mot + nom, dans une place réservée, estompé après 8 s | passer à la suivante | Vu |
| Fin | récapitulatif (présents, non envoyés, réseau) avant d'effacer | continuer ou effacer en connaissance | Vu |

## Formulaires (lots 4 et 5)

| État | Traitement |
|---|---|
| Erreur de champ | sous le champ, 16 px, phrase qui dit quoi faire (« Choisis une salle. ») ; la saisie reste |
| Envoi en cours | bouton « Envoi… » désactivé (`BoutonAttente`, `useFormStatus`) |
| Interruption (onglet fermé, rechargement, session expirée) | brouillon repris avec son heure, effaçable |
| Succès avec changement de page | brouillon effacé |
| Succès sur place | message de succès ; brouillon effacé |

## Pages publiques

| Surface | Vide | Fermé, passé |
|---|---|---|
| Agenda | « Aucun événement à venir pour l'instant » + temps forts du terrain | onglet « Passés » |
| Événement | sans objet | « Événement terminé » une fois ; « Événement annulé » ; plus d'accueil ni d'invitation |
| Recherche | invite à chercher ; « aucun résultat » avec pistes | |

## Écarts connus (passe suivante)

- Pas d'état « hors ligne » sur les pages publiques autres que le passeport (le service worker ne garde que passeport et check-in) : Lu.
- Les tableaux admin longs n'ont pas de pagination visible au-delà de 100 lignes (comptes) : Lu.
- Espace partenaire : 34 à 38 cibles sous 44 px (liens dans le texte, « Retirer ») : Vu.
