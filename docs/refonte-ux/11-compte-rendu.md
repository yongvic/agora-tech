# 11. Compte rendu final (une page)

**Périmètre** : interface d'Agora Tech, 56 pages, 5 rôles. Logique, gardes, données : intactes, à une exception d'interface près (adresse de retour de deux actions admin, D12).

## Ce qui a changé, en gestes et en erreurs

| Lot | Geste en moins | Erreur rendue impossible |
|---|---|---|
| 1. Check-in | QR illisible : 2 appuis au lieu de 4 ; caméra relancée seule (veille, autorisation déjà donnée) | coche affichée « validée » puis rejetée par le serveur ; ancien résultat pris pour la personne suivante ; liste effacée sans le savoir |
| 2. Tableau de bord responsable | check-in d'une autre communauté : 1 appui au lieu de 3 + défilement | partage de ses coordonnées avec un partenaire sans le savoir |
| 3. Agenda, événement | premier rendez-vous et « quand, où » lus sans défiler | promesse d'inscription sur un événement complet ; invitation à un événement passé |
| 4. Brouillons | demande de salle, bilan, compte rendu, avis jamais à retaper | saisie perdue (onglet fermé, session expirée) ; saisie d'une personne visible chez la suivante (effacée à la déconnexion) |
| 5. Connexion, texte, admin | motif de connexion dit ; erreurs lisibles à 16 px | 100 noms et emails à l'écran à l'ouverture de l'espace admin ; menu Compte hors de l'écran à 1024 px |
| Contre-expertise | QR du jour J en bouton principal | partenaire qui redemande faute de voir sa demande en cours |

**Mesures (130 écrans, 6 appareils, démo locale)** : violations axe WCAG A/AA 22 → 0 ; pages qui débordent 5 → 0 ; cibles sous 44 px 933 → 765 ; tests 161 → 167, tous verts.
**Verrous** : `tests/systeme-visuel.test.ts` (dans `npm test`), `npm run ux:verifier`, `/dev/composants`, `05-systeme-visuel.md`.
**Regard neuf** : 16 écrans tiennent sur 65 à ses yeux. Ses dix défauts sont vérifiés un par un dans `08-test-non-egarement.md` : 4 corrigés, 1 faux positif de mon outil, le reste dans `09-a-decider.md`.

## Ce qui reste (détail dans `09-a-decider.md`)

Emails des membres en clair ; onglets du responsable sur téléphone ; opportunité sans lien de candidature ; refus silencieux d'accès (logique) ; état « trop tôt » côté serveur (logique) ; retour après session expirée (logique) ; vouvoiement de l'admin ; signature IFT prise pour une case à cocher ; 34 à 38 petites cibles de l'espace partenaire.

## Auto-critique

- **Écran traité trop vite** : l'espace partenaire. Je l'ai seulement empêché de déborder ; ses petites cibles et sa densité restent. Raison : fréquence faible face au check-in et à l'agenda.
- **Décision prise par goût** : retirer le slogan « La tech de Lomé se retrouve ici » de la page Communautés. Le motif d'usage (annuaire sous le pli) est réel, mais le choix du nouveau titre est le mien.
- **Où un utilisateur pressé se perd encore** : les deux rangées d'onglets du responsable sur téléphone, et les trois rangées de filtres avant la première communauté.
- **Ce que j'affirme sans l'avoir vu à l'écran** : le hors ligne réel du check-in, le Wake Lock et la caméra qui démarre seule (vérifiés seulement dans un navigateur sans caméra autorisée), le rendu avec TalkBack, le rendu au soleil.
- **Hypothèse qui, fausse, rendrait une décision mauvaise** : que les appareils de l'accueil soient partagés. Si chaque responsable a son propre téléphone, effacer les brouillons à la déconnexion est inutilement prudent (sans dommage). À l'inverse, si les admins ouvrent `/admin/comptes` plusieurs fois par jour, D12 coûte un appui de trop à chaque fois.
- **Ce que j'ai retiré qu'un habitué va chercher** : les 4 tuiles de chiffres du tableau de bord responsable (le nombre de membres en attente reste dans « À faire ») et le tableau des comptes sur l'accueil admin (un lien « Gérer » le remplace). Sur téléphone, l'abonnement iCal est passé sous la liste de l'agenda.
- **Ce que je retirerais encore de l'écran principal** : sur le check-in, le compteur « N présents sur M » pourrait passer en petit sous le titre pour remonter la caméra. Je l'ai gardé grand : c'est ce que le responsable regarde pour savoir où en est la salle. Le vérifier à une vraie porte trancherait.
