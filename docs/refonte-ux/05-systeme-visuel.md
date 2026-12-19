# 5. Système visuel, lexique et verrous

La charte (bleu IFT, bleu nuit, jaune, rouge IFT, typographie titre en capitales) passe avant toute recommandation : cette passe ne l'a pas changée, elle l'a appliquée plus strictement.

## Jetons (source : `src/app/globals.css`)

| Rôle | Jeton | Usage |
|---|---|---|
| Action | `--laterite` (= `--ift`, #1e73be) | boutons principaux |
| Lien | `--lien` | liens et actions secondaires (contraste vérifié clair et sombre) |
| Fond, surface, trait | `--fond`, `--surface`, `--trait` | pages, cartes, séparations |
| Texte | `--encre`, `--encre-2` | texte courant ; aides et métadonnées (jamais une décision) |
| Bloc | `--bloc`, `--sur-bloc` | en-têtes bleu nuit |
| États | `--succes`, `--alerte`, `--danger` (+ `-doux`) | toujours avec un mot ou un pictogramme, jamais la couleur seule |
| Accent de titre | `--accent-titre` ; `--laterite-vif` sur fond sombre | mot en `<em>` d'un titre ; une carte claire posée sur un bloc sombre reprend l'accent des fonds clairs (lot 3) |

Mouvement : animations sous `prefers-reduced-motion: reduce` neutralisées (`globals.css`, deux blocs).

## Échelle de texte (D9)

| Taille | Pour |
|---|---|
| 16 px (`text-base`) et plus | tout ce qui sert à décider : erreurs de champ, mots d'état, heure d'accueil, places libres, motifs |
| 14 px (`text-sm`) | aides sous les champs, métadonnées, textes rouges secondaires (« Supprimer », « Retirer ») |
| 12 px (`text-xs`, `.etiquette`) | repères courts en capitales (catégorie, numéro, date) ; jamais une phrase. Encore 156 occurrences : la plupart sont des repères, le reste est à revoir écran par écran. |

## Lexique

| On écrit | On n'écrit pas | Pourquoi |
|---|---|---|
| tutoiement dans les espaces des membres et le public | mélange tu/vous sur un même écran | cohérence (l'espace admin garde le vouvoiement, choix à confirmer, `09-a-decider.md`) |
| « Valider l'entrée », « Entrée validée », « Déjà entrée », « Refusé » | « Présence enregistrée » pour tous les cas | un mot d'état par issue |
| « places libres » | « places réservées » en titre | on décide sur ce qui reste |
| « Se connecter pour rejoindre la liste d'attente » | « Se connecter pour s'inscrire » sur un événement complet | ne pas promettre |
| « Effacer le brouillon », « Terminer le check-in… » | « Êtes-vous sûr ? » | dire la conséquence, pas demander une confiance |
| deux-points, virgule, parenthèses | le tiret cadratin | règle de l'équipe (vérifiée par test) |
| heures « 14 h 00 », dates « mardi 22 décembre 2026 » | « 14:00 » dans une phrase | typographie française |

## Verrous (phase 14)

1. **Test du système visuel** (`tests/systeme-visuel.test.ts`, lancé par `npm test`) : cliquet sur les couleurs et tailles de texte codées en dur (plafonds relevés le 19/12 : 50 couleurs en classe, 30 tailles, 9 couleurs en `style`), aucun texte rouge en 12 px, aucun tiret cadratin dans `src/`, brouillons sans mot de passe ni fichier. Un nouveau besoin de couleur devient un jeton dans `globals.css`. Quand un nettoyage fait baisser un compteur, baisser le plafond.
2. **Vérification de non-régression de l'interface** (`npm run ux:verifier`, contre la démo locale `npm run demo -- --ephemere`) : refait les captures dans `captures/verif/` (non versionné) et compare à `captures/apres/rapport.json`. Échoue sur : page en erreur, violation axe WCAG A/AA, nouveau débordement horizontal, plus de petites cibles qu'avant. Alerte (sans bloquer) si le premier écran diffère de plus de 6 % des pixels : les données de démo suivent la date du jour.
3. **Page de référence des composants** : `/dev/composants` en développement (introuvable en production). Boutons, champs avec aide et erreur, messages, jauge de places, monogrammes, avec les seuils rappelés en tête.
4. **Captures** : `npm run ux:captures -- apres` refait la référence après un changement voulu ; `--roles=`, `--appareils=`, `--filtre=` pour viser des écrans.

Pourquoi pas une règle ESLint : le dépôt passe le lint sans avertissement ; une règle « avertissement » sur 89 valeurs existantes aurait noyé les vrais signaux, une règle « erreur » aurait bloqué le build. Le cliquet en test empêche d'en ajouter sans casser l'existant.
