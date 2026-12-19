# 01. Contexte d'usage, établi avant toute décision

Sources : `PARCOURS.md`, `ECRANS.md`, `PASSATION.md` (dossier parent), données de démo (`scripts/donnees-demo.mjs`), code.
Aucune donnée de production consultée. Chaque point porte sa certitude : **Lu** (document ou code), **Supposé** (hypothèse, avec ce qui la vérifierait).

## 1. Fiches de rôle

### Public sans compte (visiteur)
- Appareil : téléphone Android d'entrée et de milieu de gamme (Tecno, Infinix, Itel, Samsung A), 360 × 740 à 412 × 915, portrait. **Supposé** (marché togolais ; à vérifier par Vercel Analytics, qui est branché).
- Arrive par un lien WhatsApp vers un événement, plus rarement par l'accueil. Lecture d'une main, debout ou dans un taxi-moto à l'arrêt, data limitée et chère. **Lu** (PARCOURS.md).
- Attention : quelques secondes. Ce qu'il cherche : quoi, quand, où, est-ce gratuit, reste-t-il de la place.
- Ne doit jamais voir : email, téléphone, nom complet d'une personne inscrite ou d'un auteur d'avis ; ce qui se passe dans les espaces.

### Participant (16 à 30 ans, étudiant ou jeune actif)
- Téléphone, une main. Moments critiques : **dans la file à l'entrée**, où il doit sortir son QR en moins de 5 secondes, lumière variable (hall, soir), réseau de l'IFT saturé. **Lu**.
- Fréquence : quelques fois par mois. Ancienneté : de premier jour à habitué.
- Ce qu'il tient dans l'autre main : sac, ordinateur, casque de moto. **Supposé**.
- Ne doit jamais voir : les données des autres participants.
- Qui voit son écran : la personne qui scanne (elle voit le QR, le nom, et ce qui est dessous si on fait défiler).

### Responsable de communauté (bénévole)
- Téléphone le jour J, ordinateur le reste du temps (préparer une demande de salle, gérer les membres). **Lu** (ECRANS.md, refonte des espaces du 18/12).
- **Le rush** : à la porte de la salle, 18 h 00, file de 25 à 150 personnes, une main sur le téléphone, l'autre qui oriente les gens, interrompu toutes les 20 secondes, réseau instable, salle parfois tamisée. 4 à 8 scans par minute au pic. **Supposé** (débit d'une file d'accueil à un scan, à mesurer sur un vrai événement).
- Ancienneté : variable ; un responsable peut confier le téléphone à un bénévole qui n'a jamais vu l'écran. Celui-là doit réussir sans formation.
- Ne doit jamais voir : les données d'une autre communauté, les réservations des autres au-delà des heures prises.
- Qui voit son écran : **la file d'attente**, de face ou par-dessus l'épaule.

### Partenaire (entreprise, ambassade, fondation)
- Ordinateur, au bureau, calme, occasionnel. **Lu**.
- Ne doit jamais voir : les données nominatives des participants ; seulement des chiffres agrégés.

### Admin IFT (équipe de l'Institut)
- Ordinateur portable de bureau, 1366 × 768 le plus probable, deux mains, clavier. Quotidien. **Lu** (mesure faite le 18/12 sur cet écran) / **Supposé** pour la résolution exacte.
- Travaille des files : demandes de salle, candidatures de communautés, avis à modérer, conventions, rapport d'impact.
- Qui voit son écran : un partenaire ou un responsable reçu au bureau.

## 2. Le produit

- **Appareil maître** : téléphone pour le public, le participant et le responsable le jour J ; ordinateur pour l'admin, le partenaire et le responsable en préparation.
- **Lumière** : salle de spectacle tamisée le soir, médiathèque éclairée, extérieur en plein soleil devant l'IFT. **Supposé**.
- **Réseau** : instable à l'IFT les soirs d'affluence (Wi-Fi saturé, 3G). D'où le check-in hors ligne et le passeport mis en cache (déjà en place, **Lu** `service-worker.tsx`).
- **Bruit** : un son ou une vibration ne porte jamais seul une information (le check-in vibre au scan, le texte suit : **Lu** `ecran.tsx:179`).
- **Veille et interruption** : le téléphone s'éteint entre deux scans ; la page doit reprendre dans le même état.
- **Appareil partagé** : le téléphone du check-in peut passer d'un bénévole à l'autre.
- **Moments critiques** : ouverture des portes (rush de check-in), changement de bénévole à la porte, fin d'événement (bilan, effacement de la liste), lundi matin côté admin (file de la semaine).

## 3. « La carte » en chiffres (agenda des événements)

Mesuré sur les données de démo (réalistes, conçues sur le modèle des communautés réelles), pas sur la production.

| Donnée | Valeur |
|---|---|
| Événements à venir affichés | 10 (13 dans le jeu complet) |
| Communautés organisatrices | 4 (7 avec les pistes locales) |
| Formats | 6 (Atelier, Formation, Hackathon, Meetup, Conférence, Table ronde) |
| Thèmes | 8 (Mobile, Web, Cyber, IA, Data, Cloud, Design, Python) |
| Longueur des titres | médiane 25 caractères, maximum 37 (« Protéger sa PME des arnaques en ligne ») |
| Événements avec affiche | 100 % en démo ; en production, dépend des communautés (stockage Blob) |
| Capacité | de 12 à 150 places |
| Événements par jour | 1 le plus souvent, 2 au plus |

Conséquence : avec 10 à 30 événements à venir, la recherche n'est pas nécessaire dans l'agenda (elle existe à part) ; un filtre par thème devient utile au-delà de 4 événements (seuil déjà codé, `agenda.tsx:16`). Ce qui sert à décider : **jour, heure, titre, places restantes**. La photo (affiche) est un repère de reconnaissance pour qui a vu l'affiche sur WhatsApp, pas une information.

## 4. Matrice de visibilité

| Information | Public | Participant | Responsable | Partenaire | Admin |
|---|---|---|---|---|---|
| Événements publiés, salle, horaires | visible | visible | visible | visible | visible |
| Nombre d'inscrits / places | visible | visible | visible | visible | visible |
| Nom d'un inscrit | jamais | jamais (sauf soi) | sa communauté, sur recherche volontaire au check-in | jamais | visible |
| Email, téléphone d'un inscrit | jamais | jamais | membres de sa communauté (export privé) | jamais | visible |
| Avis | « Prénom N. » | idem | idem | agrégé | visible, modération |
| Demandes de salle | jamais | jamais | les siennes ; heures seules des autres | jamais | toutes |
| Conventions | jamais | jamais | celle de sa communauté | la sienne | toutes |
| Chiffres d'impact | agrégés publics | idem | sa communauté | agrégés | tous |
| Email d'un partenaire | jamais | jamais | après acceptation d'une proposition | soi | visible |

## 5. Scénarios d'épreuve

1. **La porte, 18 h 02.** Soirée projets étudiants, 25 inscrits, 14 dans la file. Awa scanne. Un QR ne passe pas (écran fissuré, luminosité basse) : elle doit trouver la personne par son nom sans quitter la caméra plus de 10 secondes. Un bénévole lui prend ensuite le téléphone.
2. **Le réseau tombe.** Le Wi-Fi sature à 18 h 05. Vingt présences s'accumulent sur le téléphone. Awa doit savoir, à tout moment, qu'elles ne sont pas perdues, et quand elles sont parties.
3. **Le téléphone s'éteint.** Entre deux arrivées, l'écran se met en veille 4 minutes. Au réveil, la caméra s'est arrêtée : combien de gestes pour reprendre ?
4. **L'inconnu sans passeport.** Une personne non inscrite arrive : passeport express à saisir en file, en moins d'une minute, sans perdre la saisie en cas d'erreur.
5. **Le lien WhatsApp.** Sena reçoit le lien d'un atelier sur un Itel à 360 px de large, 3G lente. Elle doit savoir en un écran : quoi, quand, où, gratuit, places, et s'inscrire.
6. **Dans la file, côté participant.** Kossi doit afficher son QR en moins de 5 secondes, téléphone en veille, réseau absent.
7. **Lundi matin à l'IFT.** Afi ouvre l'admin : 3 demandes de salle, dont une en conflit, 2 candidatures, 1 avis signalé. Elle doit tout voir sans ouvrir chaque rubrique, et ne jamais valider un créneau en conflit.
8. **Le bureau ouvert.** Un partenaire est assis à côté d'Afi pendant qu'elle travaille dans l'admin : qu'est-ce qui fuit à l'écran ?
9. **Le responsable de deux communautés.** Awa gère GDG Lomé et Femmes & Code : une réponse attend dans l'autre communauté pendant qu'elle prépare un événement.

## 6. État technique de référence (19/12, avant toute modification)

| Contrôle | Résultat |
|---|---|
| Types (`tsc --noEmit`) | 0 erreur |
| Lint (`eslint`) | 0 erreur, 0 avertissement |
| Tests (`vitest run`) | voir `10-journal-des-lots.md`, lot 0 |
| Audit axe (WCAG 2.1 A/AA) | voir `captures/avant/rapport.json` |
| Poids envoyé au navigateur | non mesuré : le build de production demande une base Postgres native (échec `P1017` constaté le 17/12 sur la base éphémère) |
