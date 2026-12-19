# 2. Inventaire des surfaces et de leurs états

56 pages (`src/app/**/page.tsx`), plus la page d'erreur et la page introuvable. Colonne « Vu » : capturé et relevé par `scripts/ux/captures.mjs` (fichiers `captures/avant/` et `captures/apres/`, nommés `role__ecran__etat__appareil`). « Lu » : état lu dans le code, pas provoqué. « Non vu » : ni provoqué ni capturé.

États considérés pour chaque surface : plein, vide, chargement, erreur serveur, refus (pas le droit), hors ligne, long (beaucoup de données), étroit (320 px), zoom 200 %.

## Public (sans compte)

| Surface | Rôle principal | États Vu | États Lu | Non vu |
|---|---|---|---|---|
| `/` accueil | découvrir | plein (6 appareils) | vide d'événements (temps forts du terrain) | hors ligne |
| `/agenda` (liste, mois, passés) | trouver un rendez-vous | plein, filtre par thème | vide (message + temps forts), thème sans résultat | 200 % |
| `/evenements/[slug]` | décider de venir, s'inscrire | à venir, complet, jour J, terminé, annulé (Lu) | inscrit, liste d'attente, communauté suspendue | session expirée pendant l'inscription |
| `/evenements/[slug]/avis` | noter | plein (participant) | refus (pas présent), avis existant | |
| `/communautes`, `/communautes/[slug]` | choisir, rejoindre | plein, communauté à validation | sans événement | |
| `/intervenants`, `/intervenants/[slug]`, `/intervenants/accord/[jeton]` | consulter, donner son accord | plein | jeton invalide | accord réel |
| `/opportunites`, `/opportunites/[slug]` | consulter | plein | vide | |
| `/trophees`, `/lieux` | consulter | plein | | |
| `/recherche` | chercher | vide, résultats | aucun résultat | |
| `/attestations/[code]` | vérifier une attestation | invalide | valide | PDF |
| `/partenaire/devenir`, `/candidature` (accueil) | candidater | plein | erreurs de champs | envoi réel |
| `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/nouveau-mot-de-passe`, `/completer-profil` | entrer | plein, avec motif (`?suite=`) | erreurs, Google indisponible | email réel |
| `/confirmer/[jeton]`, `/desabonner/[jeton]` | confirmer | | jeton invalide | |
| `/conditions`, `/confidentialite` | lire | plein | | |
| `not-found`, `error` | se remettre | introuvable | erreur | |

## Participant

| Surface | États Vu | États Lu | Non vu |
|---|---|---|---|
| `/mon-espace` | plein (6 appareils) | sans inscription | |
| `/mon-espace/passeport` (QR d'entrée, attestations) | plein (6 appareils) | sans événement à venir, hors ligne (page gardée par le service worker) | vrai écran de téléphone au soleil |

## Responsable de communauté

| Surface | États Vu | États Lu | Non vu |
|---|---|---|---|
| `/communaute` tableau de bord | plein, deux communautés, check-in du jour | rien à faire, communauté en candidature | |
| `/communaute/checkin/[slug]` | plein, recherche, trop tôt, entrée validée, fin du check-in | hors ligne, serveur en panne, session expirée, déjà entrée, QR d'un autre événement | vraie caméra, file réelle, veille réelle |
| `/communaute/demandes`, `/[numero]`, `/nouvelle` | plein, erreurs, brouillon repris | conflit de créneau, affiche lue par l'IA | IA réelle, envoi de fichier réel |
| `/communaute/evenements`, `/apres/[slug]` | plein | sans compte rendu, photos | |
| `/communaute/membres`, `/intervenants`, `/vitrine` | plein | en attente, vide | |

## Partenaire

| Surface | États Vu | États Lu | Non vu |
|---|---|---|---|
| `/partenaire` | validé, en attente (6 appareils) | refusé, sans proposition | |

## Admin IFT

| Surface | États Vu | États Lu | Non vu |
|---|---|---|---|
| `/admin` (à faire) | plein | rien à faire | |
| `/admin/comptes` (nouvelle, D12) | plein, téléphone en fiches | recherche sans résultat | |
| `/admin/demandes`, `/[numero]` | plein | décision, conflit | |
| `/admin/communautes`, `/partenaires`, `/conventions` (+ `[numero]`, `nouvelle`) | plein | | génération de convention réelle |
| `/admin/salles`, `/trophees`, `/opportunites`, `/lettre`, `/canaux`, `/impact`, `/notion`, `/moderation` | plein | | envoi réel (lettre, Notion) |

## Écrans orphelins

Aucun : chaque page est atteinte par la navigation (barre du bas, colonne latérale, palette « Aller à… », liens de contenu). `/admin/comptes` est dans les rubriques admin et la palette, et liée depuis l'accueil admin. `/dev/composants` est volontairement hors navigation (développement seulement, introuvable en production).
