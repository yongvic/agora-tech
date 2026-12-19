# 09. À décider par toi, non vérifié, changements de logique proposés

## Changements de logique proposés (non appliqués : contrainte dure § 8)

1. **Fenêtre du check-in.** Le check-in ouvre 24 h avant l'événement (`src/lib/checkin.ts`, `evenementPourCheckin`), mais le serveur refuse toute présence datée de plus de 3 h avant le début (`synchroniser`, `dansFenetre`). Avant, un responsable qui testait le matin voyait « Présence cochée », puis « entrée non reconnue : QR périmé ». L'écran refuse désormais la coche avant la fenêtre et donne l'heure d'ouverture (lot 1). **Proposition** : garder les deux règles mais renvoyer un état `trop_tot` distinct de `invalide`, pour que le message du serveur dise la vraie cause si une coche part quand même (horloge du téléphone fausse).
2. **Retour après une session expirée.** `exigerRole` (`src/lib/session.ts:26`) renvoie vers `/connexion` sans `suite` : après reconnexion, la personne arrive sur l'accueil de son rôle, pas sur la page qu'elle quittait. Le proxy, lui, garde la page. **Proposition** : passer le chemin de la page (en-tête `referer` contrôlé par `cheminSur`) à `/connexion?suite=`. Les brouillons (D6) protègent déjà la saisie.
3. **Doublon d'envoi des décisions.** Les boutons d'action serveur sont désactivés pendant l'envoi (anti double appui côté écran). Côté serveur, les transitions d'état refusent déjà une seconde décision sur une demande traitée (`src/lib/demandes.ts`, **Lu** partiellement) ; confirmé pour « Accepter une proposition de soutien » : `repondreProposition` ne traite qu'une proposition encore au statut `envoyee`, un second appui est sans effet (**Lu**, lot 2). Rien à changer.

## Décisions prises que tu peux renverser

- **Tutoiement partout.** Le site tutoie (« Connecte-toi », « Tu es inscrit·e ») mais l'écran de check-in vouvoyait par endroits (« vous scannez », « vérifiez »). J'ai retenu le tutoiement (public jeune, ton des communautés). Question ouverte depuis le 17/12 dans `PASSATION.md` (🔵). Retour arrière : faible (texte seul).

- **Comptes sortis de l'accueil admin (D12).** Seul changement fait côté serveur : l'adresse de retour de `changerRole` et `supprimerCompte` (`/admin/comptes?message=…` au lieu de `/admin?message=…`). Aucune garde ni règle touchée. Retour arrière : remettre le bloc dans `src/app/admin/page.tsx` et l'ancienne adresse.
- **Vouvoiement dans l'espace admin.** L'espace admin vouvoie (« Pour supprimer votre propre compte… », « (vous) »), le reste du site tutoie. Laissé tel quel : l'admin IFT parle au nom de l'institution. À trancher.

## À décider (non traité)

- **Emails des membres affichés en clair** sur `/communaute/membres` (`page.tsx:154`), visibles de tout responsable, y compris sur un téléphone prêté à la porte. Options : masquer par défaut avec « Afficher les emails » (interface seule, je peux le faire), ou les garder visibles (usage actuel : écrire aux membres). Je n'ai pas tranché : cela change une habitude des responsables.

## Hors de mon périmètre

- `public/rencontres.webp` était déjà modifié dans la copie de travail avant cette session (168 Ko → 56 Ko). Je ne l'ai pas touché ni livré : à toi de le livrer ou de l'annuler.

## Non vérifié

- **Vrai téléphone** : caméra, Wake Lock (écran qui reste allumé), retour de veille, luminosité en plein soleil, clavier Android réel. Vérifié seulement en émulation (360 × 740) dans Chrome.
- **Mode hors ligne réel du check-in** : chemin du code relu (**Lu**), pas de coupure réseau simulée.
- **Lecteur d'écran réel** (TalkBack) : seulement l'arbre d'accessibilité et axe.
- **Poids envoyé au navigateur** : le build de production local échoue sur la base éphémère (déjà constaté le 17/12).
- **Erreur 500 de la démo locale** sous forte charge (`bind message supplies 2 parameters`, PGlite) : propre à la base de démonstration locale, pas à Neon. Elle a servi à voir l'état « erreur serveur » du check-in.
