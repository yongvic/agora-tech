# 7. Confidentialité de l'affichage (carte des fuites)

Question posée à chaque écran : **qui peut voir cet écran par-dessus l'épaule, et que voit-il qu'il ne devrait pas ?** (P2 « rien ne fuit »). Les droits serveur ne sont pas en cause ici : ils n'ont pas été modifiés.

| Écran | Témoin possible | Ce qui fuyait | Traitement | État |
|---|---|---|---|---|
| Check-in, téléphone tourné vers la file | la personne suivante dans la file | rien de nouveau : les noms ne s'affichent qu'en réponse à une recherche ou au scan, un résultat à la fois, estompé après 8 s | conservé ; aucune liste complète des inscrits à l'écran | Vu |
| Accueil admin, bureau ouvert (scénario 8) | visiteur, partenaire en rendez-vous | 100 comptes avec nom et email sous « À faire » | comptes déplacés vers `/admin/comptes` (D12) ; l'accueil n'affiche qu'un total | Vu, corrigé lot 5 |
| Tableau de bord responsable | autre membre de la communauté | rien de sensible (compteurs, titres) | | Vu |
| Proposition de soutien | | l'échange d'emails partait d'un seul appui | conséquence dite avant (D8) | Vu, corrigé lot 2 |
| Brouillons sur l'appareil | personne suivante sur un appareil partagé | risque créé par le lot 4 | clé par compte ; tout effacé à la déconnexion ; aucun brouillon sans compte ; jamais de mot de passe ni de fichier (test) | Lu + Vu |
| Page de connexion avec motif | | le motif ne contient que le type de page (événement, check-in), jamais de donnée personnelle | | Vu |
| Passeport (QR d'entrée) | entourage | QR et nom : voulu, c'est le billet | page hors ligne effacée à la déconnexion | Lu |
| URL | historique, captures d'écran partagées | aucune donnée personnelle ajoutée dans les adresses par cette passe (`?suite=` ne porte qu'un chemin) | | Lu |

Restant à examiner (non traité, noté pour la passe suivante) :

- Membres d'une communauté (`/communaute/membres`) : liste nominative avec emails, visible par tout responsable de la communauté ; à l'écran d'un téléphone prêté pendant un événement. Pas de masquage par défaut (Lu : `src/app/communaute/membres/page.tsx:154`). À décider (`09-a-decider.md`).
- Export et impression : non vérifiés (aucune impression déclenchée pendant les vérifications, conformément au mandat).
