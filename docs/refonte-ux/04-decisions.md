# 04. Registre des décisions structurantes

Format imposé par le mandat. Principes (§ 1) : **P1** rien ne se perd, rien ne part par erreur · **P2** rien ne fuit · **P3** l'expert sous pression va vite · **P4** le débutant comprend seul · **P5** tout est cohérent · **P6** marque et beauté.
Preuves : **Vu** (capture ouverte et regardée, `captures/avant/…`), **Lu** (fichier:ligne).

---

## D1. Écran étalon : le check-in, pas la page événement

| Champ | Contenu |
|---|---|
| Décision | Le check-in (`/communaute/checkin/[slug]`) est l'écran étalon : toutes les décisions y sont appliquées jusqu'au bout avant d'être propagées. |
| Alternatives écartées | **Page événement** : la plus fréquentée, mais sans pression temporelle ni action irréversible ; ses défauts coûtent un défilement, pas une personne bloquée à la porte. **Demande de salle** : longue et à fort enjeu, mais faite au calme, sur ordinateur le plus souvent. |
| Motif métier | Responsable ou bénévole, téléphone, une main, file de 25 à 150 personnes, réseau instable, écran vu par la file. Seul écran qui cumule P1 (présences hors ligne), P2 (noms d'inscrits face à la file), P3 (4 à 8 scans par minute) et P4 (bénévole sans formation). |
| Principe | P1, puis P2, P3, P4 |
| Preuve | Lu `src/app/communaute/checkin/[slug]/ecran.tsx` ; scénarios 1 à 4 de `01-contexte.md` |
| Signal de remise en cause | Les responsables délèguent le check-in à un autre outil (feuille papier, Google Form) ; ou l'analyse d'audience montre que le check-in est rarement ouvert. |
| Coût de retour arrière | Faible : c'est un ordre de travail, pas une structure. |

## D2. Check-in : la recherche par nom toujours ouverte, le résultat daté, la fin du check-in éloignée

| Champ | Contenu |
|---|---|
| Décision | 1) La recherche par nom est un champ toujours visible sous la caméra, avec un libellé (plus de volet replié). 2) Le dernier résultat porte un pictogramme, un mot d'état (« Entrée validée », « Déjà scanné », « À vérifier », « Refusé ») et son ancienneté ; après 8 s il s'estompe et la carte dit « Prêt pour la personne suivante ». 3) L'écran reste allumé tant que la caméra tourne (Wake Lock), et la caméra se rallume seule au retour de veille si elle tournait. 4) « Terminer le check-in » descend tout en bas, sous un séparateur, loin de « Envoyer maintenant », et demande toujours une confirmation qui récapitule (présents, en attente d'envoi, réseau). 5) Le passeport express garde des libellés visibles. |
| Alternatives écartées | **Onglets « Scanner / Liste / Express »** : un appui de plus pour passer de la caméra à la recherche, au moment précis où un QR ne passe pas. **Liste complète des inscrits affichée** : la file lit les noms (P2) et l'écran défile sous le doigt. **Résultat en message éphémère (toast)** : interdit pour une information qu'on ne doit pas manquer, et le bénévole regarde la personne, pas l'écran, au moment où il disparaît. |
| Motif métier | Scénario 1 (QR illisible : trouver la personne en 10 s), scénario 3 (veille de 4 min), scénario 2 (réseau coupé). Au pic, le geste le plus fréquent après le scan est la recherche par nom. |
| Principe | P1 (fin du check-in), P3 (recherche à 0 appui), P4 (mots d'état), P2 (rien de plus n'est affiché) |
| Preuve | Lu `ecran.tsx:319-354` (recherche dans `<details>`), `ecran.tsx:312-317` (résultat sans date ni pictogramme, reste affiché indéfiniment), `ecran.tsx:380-399` (« Terminer et effacer » collé à « Envoyer maintenant », sans confirmation quand la file est vide, même hors ligne, ce qui efface la liste sans pouvoir la retélécharger), `ecran.tsx:367-369` (texte d'exemple tenant lieu de libellé). |
| Signal de remise en cause | Des responsables disent ne plus voir la caméra sur petit écran (la recherche la repousse) ; mesurer la position du bas de la caméra à 360 × 740. |
| Coût de retour arrière | Faible : un seul composant client. |

## D3. Tableau de bord du responsable : le check-in du jour de toutes ses communautés en tête, plus de tuiles de comptage

| Champ | Contenu |
|---|---|
| Décision | Les événements en cours ou proches (check-in ouvert) de **toutes** les communautés gérées apparaissent en tête, avec le nom de la communauté, quelle que soit la communauté affichée. Les quatre tuiles de comptage disparaissent : leurs nombres non nuls deviennent des lignes « À faire » (« 2 demandes d'adhésion à examiner »), et le nombre d'événements à venir reste dans le titre de la section. |
| Alternatives écartées | **Garder les tuiles et masquer celles à zéro** : la mise en page change d'un jour à l'autre, et la tuile « événements à venir » ne demande aucune action. **Changer automatiquement de communauté active le jour J** : la personne se retrouve dans une communauté qu'elle n'a pas choisie, sans le comprendre. |
| Motif métier | Scénario 9 : Awa gère GDG Lomé et Femmes & Code ; sa soirée GDG commence à 18 h, la communauté affichée est Femmes & Code. |
| Principe | P3 (check-in à 1 appui), P4 (le bandeau « 1 élément à traiter » ne dit pas lequel) |
| Preuve | Vu `captures/avant/responsable__tableau-de-bord__plein__tel.png` : au-dessus du pli, « GDG Lomé : 1 élément à traiter · Afficher GDG Lomé », puis deux tuiles « 0 ». Le check-in n'apparaît qu'après changement de communauté et défilement. Lu `src/app/communaute/page.tsx:30-42,98-103`. |
| Signal de remise en cause | Un responsable de trois communautés avec trois événements le même soir : la tête de page déborde. À observer ; la liste reste courte (événements des 18 prochaines heures). |
| Coût de retour arrière | Faible. |

## D4. Agenda sur téléphone : le premier événement visible sans défiler

| Champ | Contenu |
|---|---|
| Décision | Sur téléphone, l'en-tête de l'agenda se réduit au titre et au choix de vue (l'accroche et l'abonnement iCal descendent sous la liste) ; le bloc « 10 rendez-vous… » et les filtres se fondent en une ligne ; la carte d'événement se resserre (vignette d'affiche réduite, thèmes masqués sur téléphone car déjà dans les filtres). Objectif mesuré : au moins 2 événements entiers au-dessus du pli à 360 × 740. |
| Alternatives écartées | **Liste dense sans affiche** : l'affiche est le repère de qui a vu le visuel sur WhatsApp (reconnaissance, pas décoration) ; on la garde, réduite. **Calendrier mensuel par défaut** : titres tronqués à 360 px, illisible. **Supprimer l'en-tête bleu** : il porte le changement de vue (Liste, Mois, Passés), qui doit rester en haut. |
| Motif métier | Public et participant, téléphone, quelques secondes d'attention. |
| Principe | P3, P4 |
| Preuve | Vu `captures/avant/public__agenda__plein__tel.png` : aucun événement au-dessus du pli (en-tête 380 px, compteur et filtres 140 px). Une carte mesure environ 290 px de haut. Régression depuis le 11/12 (« 3 visibles » annoncés alors). Lu `src/app/agenda/page.tsx:47-98`, `src/components/agenda.tsx:84-142`. |
| Signal de remise en cause | Le taux de clic vers les fiches baisse après la refonte (Vercel Analytics). |
| Coût de retour arrière | Faible. |

## D5. Page événement : quand, où, et les places libres au-dessus du pli

| Champ | Contenu |
|---|---|
| Décision | Le bandeau sous le titre donne la date et l'heure absolues (« Mardi 22 décembre · 14 h 00 à 17 h 00 · Médiathèque ») ; le compte à rebours reste à côté. Dans le bloc d'inscription, « 12 places libres » devient la ligne forte et « 18 sur 30 réservées » la ligne secondaire. Sans compte, sur un événement complet, le bouton dit « Se connecter pour rejoindre la liste d'attente ». Un événement terminé n'affiche plus la jauge, « Inscription gratuite, accueil 30 minutes avant » ni « Inviter quelqu'un » : il affiche les présents, l'action d'avis ou d'attestation, et « Partager ». |
| Alternatives écartées | **Garder le compte à rebours seul** : « Dans 3 jours 7 h » oblige à calculer le jour et l'heure. **Barre d'inscription collée en bas** : en concurrence avec la barre de navigation (déjà écartée le 11/12). |
| Motif métier | Scénario 5 (lien WhatsApp, 360 px, 3G) : décider en un écran. |
| Principe | P4, P3 |
| Preuve | Vu `captures/avant/public__evenement__plein__tel.png` : la date apparaît à 823 px, sous le pli (740). Vu `public__evenement-complet__plein__tel.png` (« Se connecter pour s'inscrire » sur un événement complet) et `public__evenement-passe__plein__tel.png` (jauge « 17 / 80 places réservées » et « Accueil 30 minutes avant » sur un événement terminé). Lu `src/app/evenements/[slug]/page.tsx:55-84,129-150,344-354`. |
| Signal de remise en cause | Des inscriptions faites puis annulées dans l'heure (erreur de date). |
| Coût de retour arrière | Faible. |

## D6. Brouillon gardé sur l'appareil pour toute saisie longue

| Champ | Contenu |
|---|---|
| Décision | Un mécanisme commun (`useBrouillon`) enregistre sur l'appareil, à chaque frappe, les formulaires longs : demande de salle, avis, bilan et compte rendu, candidature de communauté, nouvelle convention, lettre d'info, proposition d'opportunité, profil de communauté. Au retour, un bandeau dit « Brouillon repris (enregistré à 14 h 32) » avec « Effacer le brouillon ». Le brouillon disparaît après un envoi réussi. Jamais pour un mot de passe, ni pour le passeport express (données d'une autre personne). |
| Alternatives écartées | **Avertissement « quitter la page ? »** (beforeunload) : ne protège ni d'un onglet tué par Android, ni d'une session expirée, ni d'un rechargement après erreur réseau. **Brouillon côté serveur** : nouvelle fonctionnalité métier (table, droits), hors périmètre. |
| Motif métier | Responsable interrompu en préparant une demande (10 champs, description de plusieurs paragraphes) ; téléphone qui tue l'onglet ; session expirée qui renvoie à la connexion. |
| Principe | P1 |
| Preuve | Lu : aucun usage de `localStorage` hors check-in (recherche « brouillon », « localStorage »). Lu `src/lib/session.ts:26-28` : une session expirée pendant l'envoi renvoie à `/connexion`, la saisie est perdue. |
| Signal de remise en cause | Un brouillon d'une communauté réapparaît chez une autre personne sur un appareil partagé : la clé du brouillon inclut l'identifiant de l'utilisateur, et la déconnexion efface les brouillons. |
| Coût de retour arrière | Faible : un crochet et un bandeau. |

## D7. Pages d'authentification : dire pourquoi on est là

| Champ | Contenu |
|---|---|
| Décision | Quand la connexion est demandée pour atteindre une page (`?suite=`), l'en-tête dit « Connecte-toi pour continuer » et « Tu reviendras directement à la page demandée », au lieu de « Bon retour ». |
| Alternatives écartées | **Laisser « Bon retour »** : faux pour une première visite. **Afficher l'adresse demandée** : jargon (`/communaute/membres`). |
| Principe | P4 |
| Preuve | Vu `captures/avant/public__espace-sans-compte__refus__tel.png`. Lu `src/app/(auth)/connexion/page.tsx:20-23`. |
| Signal de remise en cause | Aucun attendu. |
| Coût de retour arrière | Faible. |

## D8. Accepter une proposition de soutien : conséquence dite avant l'appui

| Champ | Contenu |
|---|---|
| Décision | « Accepter et échanger nos emails » s'ouvre en confirmation courte qui nomme le partenaire et ce qui sera partagé ; « Décliner » est séparé et sans risque. Les deux boutons montrent leur état d'envoi. |
| Alternatives écartées | **Annulation immédiate** : impossible, l'email est envoyé au partenaire à l'acceptation. **Laisser tel quel** : deux boutons voisins, l'un partage une donnée personnelle de façon définitive. |
| Principe | P1, P2 |
| Preuve | Lu `src/app/communaute/page.tsx:150-166`. |
| Coût de retour arrière | Faible. |

## D9. Échelle de texte : rien qui serve à décider sous 16 px sur téléphone

| Champ | Contenu |
|---|---|
| Décision | Erreurs de champ, mots d'état (check-in, inscription), heure d'accueil, et libellés de statut passent à 16 px minimum. Les aides et métadonnées restent à 14 px. Les étiquettes monospace en capitales (12 px) restent réservées aux repères (catégorie, numéro), jamais à une phrase. |
| Alternatives écartées | **Tout passer à 16 px** : la hiérarchie s'écrase, les pages s'allongent. **Garder 12 px** : illisible à bout de bras, au soleil. |
| Principe | P4, P5 |
| Preuve | Lu : 216 occurrences de `text-xs` ; `src/components/ui.tsx:98-106` (erreurs de champ à 12 px) ; `ecran.tsx:280,315` (état réseau et détail du résultat en capitales 12 px). |
| Coût de retour arrière | Faible. |

## D10. Page Communautés : l'annuaire d'abord

| Champ | Contenu |
|---|---|
| Décision | En-tête court (« Les communautés », une phrase), sans les deux boutons ; l'annuaire vient juste dessous ; « Cette semaine à Lomé » passe après l'annuaire. Tutoiement dans l'encart « Ta communauté n'y est pas ? ». |
| Alternatives écartées | **Garder le slogan de l'accueil** : même phrase sur deux pages, et l'annuaire sous le pli sur téléphone (Vu). **Supprimer « Cette semaine »** : utile à qui arrive par cette page, il reste, plus bas. |
| Motif métier | On vient sur cette page pour choisir une communauté à rejoindre ; l'agenda a sa propre page. |
| Principe | P4, P3 |
| Preuve | Vu : `captures/avant/public__communautes__plein__tel.webp`, aucune communauté au premier écran ; « Explorer les communautés » ne faisait que défiler la page. |
| Signal de remise en cause | Baisse des inscriptions de communautés (le bouton du haut a disparu, celui du bas reste). |
| Coût de retour arrière | Faible (un fichier). |

## D11. Événement terminé : dire une seule fois qu'il est terminé, puis ce qui reste à faire

| Champ | Contenu |
|---|---|
| Décision | Bandeau « Événement terminé » dans l'en-tête ; dans la carte, le nombre d'inscrits (sans jauge), les présents vérifiés, et l'action restante : avis et attestation, ou « Tu y étais ? Connecte-toi pour ton avis et ton attestation ». Plus d'heure d'accueil ni de « Inviter quelqu'un » une fois l'événement passé ou annulé. |
| Alternatives écartées | **Tout masquer** : la preuve de fréquentation (présents vérifiés) intéresse partenaires et communautés. **Garder la jauge** : « Inscriptions fermées » sur une barre pleine se lit comme « complet ». |
| Principe | P4 |
| Preuve | Vu : `captures/avant/public__evenement-passe__plein__tel.webp` (jauge, « Accueil 30 minutes avant », « Inviter quelqu'un » sur un événement d'octobre). |
| Coût de retour arrière | Faible. |

## D12. Comptes de la plateforme : une page à part, plus sur l'accueil admin

| Champ | Contenu |
|---|---|
| Décision | Le tableau des comptes (noms, emails, rôle, suppression) quitte l'accueil admin pour `/admin/comptes` (rubrique « Comptes » de la barre latérale et de la palette). L'accueil n'affiche que le nombre de comptes et un lien « Gérer ». Les messages de résultat (rôle changé, compte supprimé) s'affichent sur la page Comptes. Sur téléphone, une fiche par compte au lieu d'un tableau à faire défiler. |
| Alternatives écartées | **Masquer les emails par défaut sur l'accueil** : un clic de plus pour chaque recherche, et la liste des noms reste visible. **Garder tel quel** : scénario 8 (bureau ouvert), 100 noms et emails à l'écran à chaque ouverture de l'espace. |
| Motif métier | L'accueil admin sert chaque matin à traiter les demandes ; la gestion des comptes est rare (changement de rôle, demande de suppression). |
| Principe | P2, P3 |
| Preuve | Lu `src/app/admin/page.tsx` (avant : 100 comptes avec emails sous « À faire ») ; Vu `captures/avant/admin__accueil__plein__tel.webp` (débordement horizontal causé par ce tableau). |
| Signal de remise en cause | Les admins reviennent sans cesse de l'accueil à Comptes : ajouter alors la recherche de compte dans la palette. |
| Coût de retour arrière | Faible : le bloc est déplacé tel quel ; la redirection des deux actions est le seul changement côté serveur (adresse de retour). |

## D13. Emails des membres masqués par défaut

| Champ | Contenu |
|---|---|
| Décision | Sur `/communaute/membres`, chaque email s'affiche masqué (`k•••@demo.test`) ; « Afficher les emails » les montre en entier pour toute la page, « Masquer les emails » revient en arrière. Le choix suit les filtres (en attente, membres, refusées) et tombe à la prochaine visite. Masquage fait côté serveur : l'adresse n'est pas dans la page tant qu'on ne la demande pas. |
| Alternatives écartées | **Garder les emails en clair** : liste nominative lisible par la file sur un téléphone prêté à la porte, ou sur un écran partagé. **Les retirer de la liste** : on ne distingue plus deux homonymes, et écrire à un membre oblige à passer par l'export. **Révéler email par email** : un appui par personne pour un besoin qui porte souvent sur toute la liste. |
| Motif métier | Écrire aux membres reste possible (« Afficher les emails », ou l'export CSV déjà présent) ; voir les adresses n'est utile que ponctuellement. |
| Principe | P2, puis P3 (un seul appui pour tout révéler) |
| Preuve | Lu `src/app/communaute/membres/page.tsx:154` (avant) ; Vu dans le navigateur (compte Kodjo, téléphone) : masqué par défaut, aucune adresse en clair dans le code de la page, révélation et retour. |
| Signal de remise en cause | Des responsables qui affichent les emails à chaque visite : garder alors le choix en mémoire sur l'appareil. |
| Coût de retour arrière | Faible (un fichier). |
