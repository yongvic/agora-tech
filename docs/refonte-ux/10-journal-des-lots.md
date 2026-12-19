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
