# 8. Test de non-égarement et contre-expertise

Six questions par écran : **Q1** en une seconde, où suis-je ? **Q2** action principale, est-elle la plus visible ? **Q3** comment revenir, sortir sans rien casser ? **Q4** vide, échec, pas le droit ? **Q5** ce qui peut être mal compris par quelqu'un de pressé ? **Q6** interrompu cinq minutes, je retrouve où j'en étais ?

Preuve : Vu (capture `captures/apres/`), Lu (code), Supposé. Une réponse Supposé n'est pas une réussite.

## A. Mes réponses sur les écrans principaux

| Écran, rôle | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Preuve | Statut |
|---|---|---|---|---|---|---|---|---|
| Check-in, responsable, tel | titre de l'événement (h1), « Check-in · horaire · salle » | scanner ; « chercher la personne » toujours visible dessous | « ← Ma communauté » en haut ; la file reste sur le téléphone | liste absente, serveur en panne, session expirée, trop tôt : chacun a sa phrase et son geste | un résultat ancien pris pour le suivant : estompé après 8 s et daté (« il y a N s ») | oui : présences et file gardées sur le téléphone, caméra relancée | Vu (tel, ordi), Lu (hors ligne) | tient |
| Tableau de bord, responsable, tel | « Bonjour Awa », communauté active | « Ouvrir le check-in » de la soirée du jour, en tête | barre du bas, onglets | « Rien à faire » ; communauté en candidature | le sélecteur de communauté pourrait faire croire que le check-in GDG n'est pas le sien : le nom de la communauté est écrit | oui (rien à saisir) | Vu | tient |
| Agenda, public, tel | « L'agenda », onglet Liste actif | ouvrir un rendez-vous : le premier est visible | barre du bas | message vide + temps forts | les filtres de thème défilent de côté (un indice : la dernière pastille est coupée) | oui | Vu | tient |
| Événement à venir, public, tel | titre, date, heure, lieu | « Se connecter pour s'inscrire » sous « 12 places libres » | retour du navigateur, barre du bas | complet, terminé, annulé : libellés propres | aucun écart relevé | oui (connexion avec retour sur la page) | Vu | tient |
| Événement complet, public, tel | idem | « Se connecter pour rejoindre la liste d'attente » | idem | | « liste d'attente » doit être comprise : la position s'affiche une fois inscrit | oui | Vu | tient |
| Événement terminé, public, tel | « Événement terminé » une fois | avis et attestation (ou connexion pour les obtenir) | idem | | | oui | Vu | tient |
| Communautés, public, tel | « Les communautés », nombre | choisir une communauté : filtres puis cartes | barre du bas | « Aucune communauté pour l'instant » | trois rangées de filtres avant la première carte | oui | Vu | à surveiller (filtres) |
| Connexion avec motif, public, tel | « Se connecter » + phrase de motif | se connecter | barre du bas, logo | erreurs de connexion en phrase | | le motif reste dans l'adresse | Vu | tient |
| Demande de salle, responsable, tel | « Réserver une salle », étapes numérotées | remplir et « Envoyer la demande » | « ← Ma communauté » ; brouillon gardé | erreurs sous chaque champ, 16 px | les créneaux déjà pris s'affichent seulement après le choix de la salle et du jour | oui : brouillon repris avec son heure | Vu | tient |
| Accueil admin, ordi | « À faire », date | « Traiter → » sur chaque ligne | colonne latérale | « Rien n'attend de décision pour l'instant » | | oui | Vu | tient |
| Comptes, admin, ordi et tel | « Comptes », total | chercher, changer un rôle | colonne latérale | recherche sans résultat : « Aucun compte ne correspond à… » avec la marche à suivre (ajouté après ce test) | « Supprimer » ouvre une confirmation sur place qui dit ce qui est effacé | oui | Vu | tient |
| Espace partenaire, ordi | nom de l'entreprise, statut | répondre aux propositions | colonne latérale | en attente : écran dédié | 34 à 38 petites cibles (liens, « Retirer ») | oui | Vu | à reprendre (cibles) |

## B. Regard neuf (agent sans accès au code ni à ce dossier)

Un agent qui n'avait vu ni le code ni ces documents a reçu les 65 premiers écrans « après » (appareil maître de chaque rôle) et les six questions, avec des notes de 1 à 5 sous cinq regards : (a) la personne la plus pressée, (b) première visite, (c) par-dessus l'épaule, (d) accessibilité, (e) directeur artistique. Tableau complet, sans retouche : `08b-regard-neuf-brut.md`.

**Résultat brut : 16 écrans « tient », 49 « à reprendre »** (un écran bascule dès qu'une question est ratée ou qu'une note passe sous 4). Sévère, et c'est le but : il juge sur l'image seule, sans savoir ce qui est voulu.

### Écarts entre ses réponses et les miennes, et ce que j'en ai fait

| # | Son constat | Vérification | Suite |
|---|---|---|---|
| 1 | La candidature d'une communauté est une page introuvable | Faux positif de mon outil : `/candidature` n'existe pas, la candidature est sur l'accueil (`/#inscrire-communaute`). Aucun lien du site ne mène à `/candidature` (Lu). | adresse corrigée dans `scripts/ux/captures.mjs` |
| 2 | « Devenir partenaire » tombe sur une connexion générique | Vrai : la page demande un compte, et le motif était générique | motif dédié : « Pour proposer un partenariat, connecte-toi, ou crée un compte gratuit plus bas… » (corrigé) ; une page publique de présentation du partenariat serait une fonctionnalité : `09-a-decider.md` |
| 3 | Opportunité sans moyen de candidater | Vrai quand l'entreprise n'a pas rempli le lien (champ facultatif) | `09-a-decider.md` (rendre le lien obligatoire est une règle métier) |
| 4 | Check-in : la caméra demande un appui, en bas du premier écran | Vrai pour l'appui. « 15 h 00 » et « 1 présent » viennent de l'heure de la démo et de mon essai : à 18 h, le bandeau disparaît | la caméra démarre seule quand le téléphone l'a déjà autorisée (corrigé) |
| 5 | Jour J : QR d'entrée en simple lien, « libérer ma place » au même poids | Vrai (la désinscription demande une confirmation, mais l'œil hésite) | QR en bouton principal, désinscription séparée par un filet (corrigé) |
| 6 | Onglets du responsable coupés aux bords sur téléphone ; « après » identique à « événements » | Coupure : voulue (indice de défilement), mais lue comme un défaut. « après » : défaut de mon outil, qui ne trouve pas de lien vers un bilan sur l'onglet « À venir » et se rabat sur la liste (Vu dans `captures/apres/rapport.json`, adresse finale `/communaute/evenements`) ; l'écran de bilan n'a donc pas été jugé | onglets : `09-a-decider.md` (passer à deux lignes coûte 50 px sur chaque écran) |
| 7 | Partenaire en attente : « Pas encore de profil… Faire une demande » | Vrai (Lu `src/app/partenaire/page.tsx:33`) | « Demande en cours d'examen… inutile d'en envoyer une autre » ; « Demande non retenue » pour un refus (corrigé) |
| 8 | Refus sans explication (participant vers `/admin`, avis hors délai) | Vrai ; le renvoi silencieux vient de `exigerRole` (garde serveur) | `09-a-decider.md` (changement de logique proposé) |
| 9 | Emails non configurés signalés à un seul endroit | Propre à la démo locale (aucun email n'y part) ; en production les emails sont configurés | à surveiller : un bandeau sur l'accueil admin si la configuration manque, `09-a-decider.md` |
| 10 | Admin : emails en clair, « Supprimer » collé à « Enregistrer » | Emails : voulus sur les pages de gestion, déjà sortis de l'accueil (D12). « Supprimer » ouvre une confirmation qui dit ce qui est effacé : pas « à un clic de travers » (Lu) | rien de plus dans cette passe |
| autre | Petit rectangle vide avant « avec l'Institut français du Togo », pris pour une case à cocher | Vrai : c'est le drapeau stylisé de la signature IFT, illisible à cette taille | charte : `09-a-decider.md` |
| autre | « 6 rendez-vous » en liste et « 7 » en mois | Vrai : la liste ne compte que ce qui n'est pas fini, le mois compte tout le mois | `09-a-decider.md` |

## C. Notes de contre-expertise (mes notes, après corrections)

Échelle 1 à 5. Regards : (a) responsable en pleine affluence ou personne la plus pressée, (b) nouvelle personne, (c) témoin par-dessus l'épaule, (d) accessibilité, (e) directeur artistique.

| Écran | a | b | c | d | e | Sous 4 : traitement |
|---|---|---|---|---|---|---|
| Check-in (tel) | 4 | 4 | 5 | 4 | 4 | |
| Tableau de bord responsable (tel) | 4 | 3 | 5 | 4 | 3 | (b, e) onglets coupés et trois niveaux de navigation : `09-a-decider.md` |
| Agenda (tel) | 4 | 4 | 5 | 4 | 4 | |
| Événement, à venir, complet, terminé (tel) | 5 | 4 | 5 | 4 | 4 | |
| Communautés (tel) | 3 | 4 | 5 | 4 | 4 | (a) trois rangées de filtres avant la première carte : passe suivante |
| Connexion avec motif (tel) | 4 | 4 | 5 | 4 | 4 | |
| Demande de salle (tel) | 4 | 4 | 5 | 4 | 4 | |
| Passeport (tel) | 5 | 4 | 3 | 4 | 4 | (c) nom et QR lisibles : c'est le billet, voulu |
| Accueil admin (ordi) | 4 | 4 | 5 | 4 | 4 | |
| Comptes admin (ordi, tel) | 4 | 4 | 3 | 4 | 4 | (c) emails en clair : page de gestion, ouverte exprès (D12) |
| Espace partenaire (ordi) | 4 | 3 | 5 | 3 | 4 | (b, d) 34 à 38 petites cibles : passe suivante, `06-etats.md` |
| Modération (ordi) | 4 | 4 | 3 | 4 | 4 | (c) noms et emails des auteurs d'avis : nécessaires pour modérer, à revoir avec l'IFT |
