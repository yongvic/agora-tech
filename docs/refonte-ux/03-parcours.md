# 3. Parcours par rôle

Pour chaque parcours : appuis et défilements avant et après la refonte (comptés sur téléphone 360 × 740, démo locale), puis les quatre questions : **Où suis-je ? Que puis-je faire ? Que se passe-t-il ? Que se passera-t-il si j'appuie ?** Niveau de preuve : Vu (capture ou manipulation dans le navigateur), Lu (code), Supposé.

Classement des lots (fréquence × gravité) : check-in (chaque événement, à la porte, sous pression) > tableau de bord responsable > agenda et page événement (chaque visiteur) > brouillons (rare mais coûteux) > connexion, texte, admin.

## Responsable à la porte (scénarios 1, 2, 3, 9)

| Tâche | Avant | Après | Preuve |
|---|---|---|---|
| Ouvrir le check-in de la soirée GDG quand Femmes & Code est la communauté active | 3 appuis + 1 défilement (changer de communauté, choisir, défiler, ouvrir) | 1 appui, au premier écran | Vu |
| Valider une personne dont le QR ne passe pas | 4 appuis (ouvrir le volet, champ, résultat, vider la recherche) | 2 appuis (champ, « Valider l'entrée ») ; la recherche se vide seule | Vu |
| Reprendre après la mise en veille du téléphone | 2 appuis (« Activer la caméra ») | 0 si le navigateur relance la caméra ; écran gardé allumé pendant le scan | Lu (Wake Lock non vérifié sur vrai téléphone) |
| Réseau coupé | état contradictoire (« En ligne » + « Liste absente ») | une phrase : « Hors ligne · 3 présences gardées sur ce téléphone » | Vu |

Quatre questions, après : où (titre de l'événement en h1, horaire, salle) ; quoi faire (scanner, ou chercher par nom, toujours visible) ; que se passe-t-il (résultat daté, compteur « N présents sur M », état réseau) ; et si j'appuie (« Terminer le check-in… » montre le récapitulatif avant d'effacer).

## Visiteur sans compte (scénarios 4 et 5)

| Tâche | Avant | Après | Preuve |
|---|---|---|---|
| Ouvrir l'agenda et voir le premier rendez-vous | 1 défilement (aucun événement au premier écran) | 0 : date, heure, titre visibles | Vu |
| Arriver par un lien WhatsApp et savoir quand et où | 1 appui + 2 défilements (seul « Dans 3 jours 7 h » au-dessus du pli) | 1 appui, 0 défilement : « Mardi 22 décembre 2026 · 14 h 00 à 17 h 00, Médiathèque » | Vu |
| Savoir s'il reste de la place | lire « 18 / 30 places réservées » puis calculer | « 12 places libres » en titre | Vu |
| Événement complet, sans compte | « Se connecter pour s'inscrire » (fausse promesse) | « Se connecter pour rejoindre la liste d'attente » | Vu |
| Se connecter depuis l'événement | « Bon retour » (alors qu'on n'a jamais eu de compte), aucun motif | motif et retour annoncés | Vu |
| Choisir une communauté | 1 défilement (annuaire sous le pli) | première communauté au premier écran | Vu |

## Participant (scénario 6)

Montrer son QR à l'entrée : inchangé (2 appuis depuis l'accueil, page gardée hors ligne). Donner son avis après l'événement : la saisie survit désormais à un onglet fermé (Vu sur la demande de salle, même mécanisme).

## Responsable au bureau

| Tâche | Avant | Après | Preuve |
|---|---|---|---|
| Voir ce qui attend une action | 4 tuiles de chiffres puis la liste | la liste « À faire », chaque ligne mène où l'on agit, adhésions comprises | Vu |
| Accepter une proposition de soutien | 1 appui, sans savoir ce qui part | 2 appuis, l'échange des emails et son caractère définitif dits avant | Vu |
| Demande de salle interrompue (onglet fermé, session expirée) | tout à retaper | brouillon repris, effaçable | Vu |

## Admin IFT (scénarios 7 et 8)

Lundi matin : l'accueil admin montre la file de décisions et rien d'autre (avant : 100 comptes avec emails dessous). Gérer un compte : 1 appui de plus (rubrique « Comptes »), assumé (D12, rare). Bureau ouvert : plus de liste de noms et d'emails visible à l'ouverture de l'espace (Vu).

## Partenaire

Espace inchangé dans cette passe, sauf le menu Compte qui ne sort plus de l'écran à 1024 px (Vu). 34 à 38 petites cibles relevées (liens dans le texte, boutons « Retirer ») : premier candidat de la passe suivante.
