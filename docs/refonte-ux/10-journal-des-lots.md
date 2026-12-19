# 10. Journal des lots

Chaque lot se livre et s'annule seul (un commit par lot sur `main`). Vérifications après chaque lot : types, lint, tests, captures et axe sur les écrans touchés.

## Lot 0. Référence (19/12, avant toute modification, commit `51d14b8`)

- Types : 0 erreur. Lint : 0 erreur, 0 avertissement. Tests : **161 sur 161** (24 fichiers, 270 s).
- Captures : 123 écrans × appareils dans `captures/avant/` (+ 6 du check-in recapturés), rapport `captures/avant/rapport.json`.
- axe (WCAG 2.1 A/AA) sur l'appareil maître de chaque rôle : `color-contrast` sur 4 écrans (pastille « Aujourd'hui » de l'agenda, titres de cartes du passeport, modération), `label-content-name-mismatch` sur 17 (nom accessible du logo différent du texte visible), `link-in-text-block` sur 1.
- Débordement horizontal : Mon espace, tableau de bord responsable et espace partenaire en tablette paysage (1024 px) ; accueil admin sur téléphone ; salles admin sur ordinateur.
- Outillage ajouté en dépendances de développement : `playwright`, `@axe-core/playwright`. Scripts : `scripts/ux/captures.mjs`, `pli.mjs` (premier écran), `planche.mjs` (planche contact), `compresser.mjs` (PNG → WebP).

## Lot 1. Check-in, écran étalon (D1, D2)

**Écran et rôle** : `/communaute/checkin/[slug]`, responsable ou bénévole, téléphone.
**Captures** : `captures/avant/responsable__checkin__plein__tel.webp` → `captures/apres/responsable__checkin__plein__tel.webp`.

| Ce qui change | Geste supprimé ou erreur rendue impossible |
|---|---|
| Recherche par nom toujours ouverte, avec un libellé | QR illisible : 1 appui (ouvrir le volet) en moins ; plus de texte d'exemple tenant lieu de libellé |
| Pendant une recherche, les résultats remplacent la caméra | Les résultats ne passent plus sous le clavier du téléphone (Vu : ils étaient sous le pli avec le clavier ouvert) |
| Recherche vidée après une coche | 1 effacement manuel en moins par personne ; la caméra revient seule |
| Résultat dans une place réservée, avec pictogramme, mot d'état, estompé après 8 s | Plus de liste qui saute de 70 px sous le doigt (Vu) ; un ancien « Présence enregistrée » ne passe plus pour celui de la personne suivante |
| Titre de l'événement en titre (h1), horaire et salle au-dessus | « Où suis-je » lisible : avant, le titre était en 12 px gris capitales |
| Écran gardé allumé pendant le scan (Wake Lock), caméra relancée au retour de veille | Scénario 3 : 2 appuis (« Activer la caméra » après veille) en moins, si le navigateur le permet |
| Hors fenêtre (plus de 3 h avant le début) : coche refusée avec l'heure d'ouverture | Erreur rendue impossible : une présence affichée puis rejetée par le serveur (Vu à 6 h 30 pour un événement de 18 h) |
| États de la liste : lente (3 s), serveur en panne (« Réessayer maintenant », nouvel essai toutes les 15 s), session expirée (« Me reconnecter » avec retour), fermée | Plus de « En ligne » + « Liste absente : ouvre cette page avec du réseau » en même temps (Vu, contradictoire) |
| « Terminer le check-in… » en bas, séparé, confirmation avec récapitulatif (présents, non envoyés, réseau) | L'effacement n'est plus voisin de « Envoyer maintenant » ; hors ligne, effacer la liste n'est plus possible sans le savoir |
| Passeport express : libellés visibles, message d'erreur qui dit ce qui manque | « Il manque le nom, un email valide » au lieu d'une liste générique |
| Textes de décision à 16 px, état réseau en phrase (« Hors ligne · 3 présences gardées sur ce téléphone ») | Lecture à bout de bras ; plus de capitales monospace de 12 px |

**Vérifié dans le navigateur (360 × 740)** : recherche « am » → 2 résultats sous le champ, caméra masquée ; coche avant la fenêtre → « Refusé · Trop tôt pour valider une entrée » ; coche dans la fenêtre (horloge simulée) → « Entrée validée · Ama Agbeko », recherche vidée, caméra revenue, envoi fait, compteur à 1 ; « Terminer le check-in… » → récapitulatif « 1 présence enregistrée. Tout est envoyé. ».
**Logique inchangée** : téléchargement, file d'attente, envoi, stockage sur le téléphone (mêmes clés), API.
**Fichiers** : `src/app/communaute/checkin/[slug]/ecran.tsx`, `page.tsx`.
**Contrôles** : types OK, lint OK, axe 0 violation (téléphone et ordinateur).

## Lot 2. Tableau de bord responsable (D3, D8)

**Écran et rôle** : `/communaute`, responsable, téléphone.
**Captures** : `captures/avant/responsable__tableau-de-bord__plein__tel.webp` → `captures/apres/responsable__tableau-de-bord__plein__tel.webp`.

| Ce qui change | Geste supprimé ou erreur rendue impossible |
|---|---|
| Les check-ins du jour de **toutes** les communautés gérées viennent en tête, avec le nom de la communauté quand on en gère plusieurs | Scénario 9 (Awa, Femmes & Code active, soirée GDG à 18 h) : avant, changer de communauté puis défiler (3 appuis + défilement) ; après, « Ouvrir le check-in » au premier écran (1 appui) |
| Les 4 tuiles de chiffres disparaissent ; leur contenu actionnable passe dans « À faire » (dont « N demandes d'adhésion à examiner ») | 1,5 écran de chiffres en moins avant la première action ; chaque ligne mène à l'endroit où l'on agit |
| Le bandeau « autres communautés » ne compte plus un check-in déjà affiché en tête | Plus de double signalement d'un même élément |
| Accepter une proposition de soutien : « Accepter… » ouvre l'explication (échange des emails, non annulable) puis « Accepter et échanger nos emails » | Erreur rendue impossible : partager ses coordonnées d'un seul appui sans savoir ce qui part ni à qui |
| Bouton de check-in à 48 px, libellé « Aujourd'hui à 18 h 00 · GDG Lomé » en 16 px | Lecture et appui en mouvement |

**Logique inchangée** : mêmes actions serveur (`repondreProposition` filtre déjà `statut: "envoyee"`, donc un double envoi est sans effet), mêmes gardes, nouvelle requête en lecture seule sur les événements publiés des communautés gérées.
**Fichiers** : `src/app/communaute/page.tsx`, `elements.tsx`, `proposition.tsx` (nouveau).
**Contrôles** : types OK, lint OK, axe 0 violation sur les 6 appareils. Débordement à 1024 px toujours présent (en-tête, traité au lot 5).

## Lot 3. Agenda, page événement, communautés, contrastes (D4, D5, D10, D11)

**Écrans** : `/agenda`, `/evenements/[slug]` (à venir, complet, jour J, terminé), `/communautes`, passeport, galerie de l'accueil, en-tête admin.

| Ce qui change | Geste supprimé ou erreur rendue impossible |
|---|---|
| Agenda sur téléphone : en-tête réduit à une ligne, compteur et abonnement iCal déplacés (le lien iCal passe sous la liste), thèmes des cartes masqués (le filtre au-dessus les porte) | Scénario 1 (inconnu, lien de l'agenda) : premier rendez-vous (date, heure, titre) visible sans défiler, avant 0 ; page de 5,9 à 5,2 écrans |
| Page événement : date absolue, horaire et salle dans l'en-tête ; compte à rebours en minuscules 14 px | Scénario 5 (lien WhatsApp) : quand et où lus sans défiler ; avant, seul « Dans 3 jours 7 h » était au-dessus du pli |
| « 12 places libres » en titre de la carte, « 18 inscrits sur 30 places » dessous | Ce qui décide (reste-t-il de la place ?) passe en premier |
| Anonyme et complet : « Se connecter pour rejoindre la liste d'attente » | Plus de promesse d'inscription sur un événement complet |
| Terminé ou annulé : plus d'heure d'accueil ni d'invitation, plus de jauge, « terminé » dit une fois | Plus d'invitation envoyée pour un événement passé |
| Communautés : annuaire sous un en-tête court, « Cette semaine » après | Première communauté au premier écran |
| Contraste : titres de cartes claires posées sur fond bleu nuit (passeport), pastille « Aujourd'hui » en blanc plein | 2 violations axe `color-contrast` en moins |
| Noms accessibles : photos de la galerie (« événement : légende (agrandir la photo) »), logo admin | 16 violations axe `label-content-name-mismatch` en moins (lecteur d'écran et commande vocale) |

**Logique inchangée** : mêmes requêtes, mêmes boutons d'inscription, même lien de connexion avec retour.
**Fichiers** : `src/app/agenda/page.tsx`, `src/components/agenda.tsx`, `src/components/evenements.tsx` (option `grand` de la jauge), `src/components/compte-a-rebours.tsx`, `src/app/evenements/[slug]/page.tsx`, `src/app/communautes/page.tsx`, `src/components/galerie.tsx`, `src/app/admin/layout.tsx`, `src/app/globals.css`.
**Contrôles** : types OK, lint OK, axe 0 violation sur les 44 captures refaites (public, participant, admin). Débordement de l'accueil admin sur téléphone toujours présent (lot 5).

## Lot 4. Brouillon gardé sur l'appareil (D6)

**Formulaires** : demande de salle, bilan d'événement, compte rendu, avis d'un participant.

| Ce qui change | Geste supprimé ou erreur rendue impossible |
|---|---|
| Chaque saisie est gardée sur l'appareil (clé propre au formulaire et au compte) ; au retour, les champs encore à leur valeur d'origine sont repris, avec « Brouillon repris, enregistré sur cet appareil à HH:MM » et « Effacer le brouillon » | Onglet fermé par le téléphone, rechargement, session expirée : la demande de salle n'est plus à retaper (P1) |
| Envoi refusé par le serveur : le brouillon reste ; envoi accepté (redirection ou « enregistré ») : il est effacé | Plus de brouillon fantôme repris après un envoi réussi |
| Déconnexion : tous les brouillons de l'appareil sont effacés, en plus des pages hors ligne | Appareil partagé : la saisie d'une personne ne s'affiche pas chez la suivante (P2) |
| Le texte proposé par l'aide à la rédaction est lui aussi gardé | Perte de la proposition si l'on quitte avant d'enregistrer |

**Exclus volontairement** : formulaires sans compte (candidature d'une communauté, connexion, inscription), mots de passe, fichiers, champs cachés. Sans compte, rien ne distingue deux personnes sur un même appareil.
**Vérifié dans le navigateur (360 × 740, compte Awa)** : titre et salle saisis, rechargement → bandeau, titre et salle repris, détails de la salle affichés ; « Effacer le brouillon » → champs vidés, détails de salle retirés, stockage vide ; envoi incomplet → « Choisis une salle. », rechargement → titre repris. Brouillon de test effacé ensuite.
**Logique inchangée** : mêmes actions serveur ; tout se passe dans le navigateur.
**Fichiers** : `src/components/brouillon.tsx` (nouveau), `src/components/deconnexion.tsx`, `src/app/communaute/demandes/nouvelle/{formulaire,page}.tsx`, `src/app/communaute/apres/formulaires.tsx`, `src/app/communaute/apres/[slug]/page.tsx`, `src/app/evenements/[slug]/avis/{formulaire,page}.tsx`.
**Contrôles** : types OK, lint OK, tests 161 sur 161.

## Lot 5. Connexion, échelle de texte, comptes admin, débordements (D7, D9, D12)

| Ce qui change | Geste supprimé ou erreur rendue impossible |
|---|---|
| Connexion avec retour (`?suite=`) : une phrase dit pourquoi (« Connecte-toi pour réserver ta place. Tu reviens ensuite sur la page de l'événement. », check-in, avis, communauté) ; « Bon retour » devient « Ton compte » | Scénario 1 : l'inconnu ne lit plus « Bon retour » ; il sait qu'il reviendra où il était |
| Erreurs de champ à 16 px (au lieu de 12), aides à 14 px | « Choisis une salle. » lisible à bout de bras |
| Comptes : page `/admin/comptes`, accueil avec un lien et le total ; recherche avec un libellé visible ; fiches sur téléphone | Scénario 8 : plus de noms et emails de tous les comptes à l'ouverture de l'espace admin (P2) |
| Entre 1024 et 1280 px, le bouton « Aller à… » se réduit | Le menu Compte ne sort plus de l'écran (Mon espace, Ma communauté, espace partenaire) |
| Salles admin : le champ Capacité tient dans sa colonne | Plus de défilement horizontal sur ordinateur |

**Changement côté serveur, d'interface seulement** : `changerRole` et `supprimerCompte` redirigent vers `/admin/comptes?message=…` au lieu de `/admin?message=…`. Gardes, règles et données inchangées.
**Fichiers** : `src/app/(auth)/connexion/page.tsx`, `src/components/ui.tsx`, formulaires à erreurs en ligne (remplacement `text-xs` → `text-base` sur les erreurs), `src/app/admin/page.tsx`, `src/app/admin/comptes/page.tsx` (nouveau), `src/app/admin/actions.ts`, `src/app/admin/rubriques.ts`, `src/components/palette.tsx`, `src/app/admin/salles/formulaire-salle.tsx`, `scripts/ux/captures.mjs` (écrans « comptes » et « connexion-motif »).
**Contrôles** : types OK, lint OK, tests 161 sur 161, axe 0 violation sur les 51 captures refaites, plus aucun débordement horizontal relevé (1024 px et admin).

## Lot 6. Emails des membres masqués (D13)

**Écran et rôle** : `/communaute/membres`, responsable, téléphone et ordinateur.

| Ce qui change | Erreur rendue impossible |
|---|---|
| Emails masqués par défaut (première lettre et domaine), « Afficher les emails » pour toute la page, « Masquer les emails » pour revenir | La file à la porte, ou un voisin de bureau, ne lit plus la liste des adresses des membres (P2) |

**Vérifié dans le navigateur (compte Kodjo, 375 px)** : `k•••@demo.test` affiché, aucune adresse en clair dans le code HTML de la page ; « Afficher les emails » → adresse complète, filtres qui gardent le choix ; « Masquer les emails » visible pour revenir.
**Logique inchangée** : mêmes requêtes, mêmes actions ; export CSV inchangé.
**Fichier** : `src/app/communaute/membres/page.tsx`.
