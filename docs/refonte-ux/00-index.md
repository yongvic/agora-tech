# Refonte UX d'Agora Tech : index de travail

Premier fichier à relire en cas de reprise. Mandat : « propriété totale du front-end et de l'expérience » (19/12/2026).
Deuxième passe : une première a eu lieu le 11/12 (`../../UX_2026-12-11.md`, dossier parent), puis la refonte des espaces du 18/12. Ce dossier part de l'état du commit `51d14b8`.

## Transposition du mandat

Le mandat est écrit pour un restaurant. Agora Tech est le portail des communautés tech de Lomé avec l'Institut français du Togo. Équivalences retenues :

| Mandat (restaurant) | Agora Tech |
|---|---|
| Rush du samedi soir | Accueil à la porte d'un événement : file de 30 à 150 personnes, check-in au téléphone |
| Serveur qui prend une commande | Responsable de communauté qui accueille (check-in) ou demande une salle |
| La carte | L'agenda des événements (public) ; les salles (responsable) |
| Composer une commande, la note | S'inscrire à un événement ; composer une demande de salle |
| Envoyer en cuisine | Envoyer la demande de salle à l'IFT ; valider une présence |
| Encaisser | Accepter / refuser une demande (admin) ; délivrer une attestation |
| Client qui lit par-dessus l'épaule | La file d'attente qui voit l'écran de check-in ; le partenaire qui voit l'écran de l'admin |
| Cuisine avec 25 bons | Admin IFT avec une file de demandes, d'adhésions, d'avis à modérer |

## Périmètre

Toutes les surfaces de `src/app` (environ 60 pages) et `src/components`, pour 5 rôles : public sans compte, participant, responsable, partenaire, admin IFT.
Hors périmètre (contrainte dure § 8) : logique métier, règles de rôles, gardes serveur, transitions d'état, schéma de données.

## Ce que j'ai pu lancer

- Démo locale `npm run demo` (base séparée `agora-demo`, port 3100, aucun email ni Notion) : **oui**.
- Comptes de test : `admin@`, `awa@`, `kodjo@`, `elom@` (responsables), `kossi@` (participant), `sena@` (partenaire validé), `yawo@` (partenaire en attente), tous `@demo.test`, mot de passe de démo (voir `scripts/donnees-demo.mjs`).
- Captures automatiques : Playwright + Chrome installé (dépendance de développement), axe-core pour l'accessibilité.
- Vrai téléphone, vraie caméra, plein soleil, lecteur d'écran réel : **non** (marqué « non vu » partout où cela compte).

## Classement des principes

Je garde l'ordre du mandat, avec une précision : « Rien ne fuit » couvre aussi l'écran de check-in tourné vers la file, et les données d'une communauté vues par une autre.

## Avancement

| Phase | État | Fichier |
|---|---|---|
| 0. Mise en place, état de référence | fait | `01-contexte.md` (référence technique), `captures/avant/` (123 écrans) |
| 1. Inventaire des surfaces | fait | `02-inventaire.md` |
| 2. Parcours | fait | `03-parcours.md` |
| 3 à 12. Angles d'analyse | fait | `04-decisions.md` (D1 à D12), `05-systeme-visuel.md`, `06-etats.md`, `07-confidentialite.md` |
| 13. Implémentation par lots | fait, lots 1 à 5 | `10-journal-des-lots.md` |
| 14. Verrouillage | fait | `tests/systeme-visuel.test.ts`, `scripts/ux/verifier.mjs` (`npm run ux:verifier`), `/dev/composants`, `05-systeme-visuel.md` |
| 15. Contre-expertise | fait | `08-test-non-egarement.md`, `08b-regard-neuf-brut.md`, compte rendu final `11-compte-rendu.md` |
| À décider par l'utilisateur | en continu | `09-a-decider.md` |

## Captures

Les images (`captures/avant/`, `captures/apres/`) restent sur la machine qui les a faites : elles ne sont pas sur GitHub (décision du 19/12, `.gitignore`). Seuls les relevés `rapport.json` y sont. Pour les refaire : `npm run demo -- --ephemere`, puis `npm run ux:captures -- apres`. Les chemins d'images cités dans ces documents renvoient à ces fichiers locaux.

## Reprendre le travail

1. `npm run demo -- --ephemere` (port 3110, données fraîches avec un événement le jour même).
2. `npm run ux:verifier` : doit finir sans échec.
3. Lire `09-a-decider.md`, puis la section « Écarts connus » de `06-etats.md` et « Restant à examiner » de `07-confidentialite.md` : c'est la passe suivante.
