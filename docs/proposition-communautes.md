# Proposition de refonte des communautés et des événements

Statut : proposition validée par l’utilisateur le 17 décembre 2026. L’implémentation est en cours.

## État des lieux

Le dépôt est une application Next.js 16.5.1, Prisma et Tailwind CSS 4. La charte est déjà portée par `src/app/globals.css` : bleu IFT `#1E73BE`, ciel `#91DAFF`, rouge `#DD3333`, jaune `#EEEE22`, Barlow Condensed pour les titres et Barlow pour le texte. Le mode sombre et la réduction des animations sont déjà pris en charge globalement.

L’annuaire `src/app/communautes/page.tsx` délègue à `GrilleCommunautes`, qui affiche des cartes identiques, sans filtre, couverture, prochaine date ni action d’adhésion. La fiche `src/app/communautes/[slug]/page.tsx` a un bandeau abstrait partagé, un logo ou monogramme, un bouton « Suivre », une chronologie sommaire et des statistiques d’inscriptions. Il n’y a pas de membres publics ni de consentement d’affichage. `src/app/agenda/page.tsx` a une vue liste et calendrier ; l’accueil présente les événements et communautés sous forme de listes/cartes homogènes. La fiche événement possède déjà un compte de places, une jauge et une affiche facultative.

Le schéma a `Communaute.logo`, `Evenement.affiche`, et `SuiviCommunaute`, qui sert à notifier par email à chaque nouvel événement. Les quatre communautés validées présentes dans `scripts/donnees-demo.mjs` sont GDG Lomé, Femmes & Code Togo, Data Lomé et Cyber Togo. Trois autres entrées de démonstration existent mais sont encore des candidatures fictives. Les affiches de démonstration sont générées dans `scripts/affiches-demo.mjs` et ne portent pas de logo de communauté.

Les sources de projet sont ici dans le dépôt : `PASSATION.md`, `design-system.md` et `PARCOURS.md`, plutôt que dans le dossier parent demandé. La passation retient déjà que le passeport participant se crée par email et mot de passe, et que les données des participants ne sont pas publiques sans consentement.

Le serveur local a démarré sur `http://localhost:3000`. La requête de page reste bloquée pendant le démarrage/rendu de l’application, et aucun navigateur de capture n’est disponible via les outils de cette session. Je ne peux donc pas confirmer ici l’apparence réellement rendue en clair/sombre, ordinateur/mobile. La recherche web est également indisponible dans cette session : aucun nouvel acteur ou logo ne peut être présenté comme vérifié sur cette base.

## Trois compositions proposées

Les mini-maquettes ci-dessous sont des maquettes HTML statiques, lisibles comme des compositions et non comme une implémentation. Elles utilisent uniquement les couleurs de la charte. Les logos sont représentés par des monogrammes tant qu’une source officielle n’a pas été établie. Chaque maquette inclut un aperçu bureau et mobile par empilement naturel.

### A. Mosaïque éditoriale et filtres

```html
<section style="font:16px Barlow, sans-serif;color:#161519;background:#F5F7FD;padding:24px">
  <p style="color:#1E73BE">LE RÉSEAU · 4 COMMUNAUTÉS</p>
  <h1 style="font:800 52px 'Barlow Condensed';margin:8px 0">LA TECH DE LOMÉ<br><span style="color:#1E73BE">SE RETROUVE ICI</span></h1>
  <nav style="display:flex;gap:8px;flex-wrap:wrap"><button>Tous</button><button>Web</button><button>Data</button><button>Cyber</button><button>Cloud</button></nav>
  <div style="display:grid;grid-template-columns:2fr 1fr;gap:12px;margin-top:20px">
    <article style="min-height:250px;background:#11455F;color:white;padding:24px"><b>GDG · monogramme</b><h2>GDG Lomé</h2><p>Mobile · Cloud · IA</p><strong>Prochain rendez-vous · Atelier Flutter</strong><p><button>Adhérer</button></p></article>
    <article style="background:#1E73BE;color:white;padding:20px"><b>FC · monogramme</b><h2>Femmes & Code Togo</h2><p>Web · Design</p><button>Découvrir</button></article>
    <article style="background:#EEEE22;padding:20px"><b>DL · monogramme</b><h2>Data Lomé</h2><p>Data · IA</p><button>Découvrir</button></article>
    <article style="background:#DD3333;color:white;padding:20px"><b>CT · monogramme</b><h2>Cyber Togo</h2><p>Cyber</p><button>Découvrir</button></article>
  </div>
</section>
```

Au-dessous de 640 px, les vignettes s’empilent, la communauté mise en avant garde sa couverture et son action. Les filtres sont des boutons clavier accessibles et gardent un état textuel.

### B. « Cette semaine à Lomé » en tête, annuaire en ruban

```html
<section style="font:16px Barlow, sans-serif;background:#fff;padding:24px;color:#161519">
  <p style="color:#1E73BE">DU 14 AU 20 DÉCEMBRE</p><h1>Cette semaine à Lomé</h1>
  <div style="display:flex;overflow:auto;gap:12px">
    <article style="min-width:260px;background:#11455F;color:white;padding:20px"><b>JEU. 17 · 18 H</b><h2>Python pour la data</h2><p>Data Lomé · 8 places</p></article>
    <article style="min-width:260px;background:#1E73BE;color:white;padding:20px"><b>SAM. 19 · 10 H</b><h2>Créer sa première appli</h2><p>GDG Lomé · dernières places</p></article>
  </div>
  <h2>Les communautés</h2><div style="display:flex;overflow:auto;gap:12px"><article>GDG Lomé · Cloud</article><article>Femmes & Code · Web</article><article>Data Lomé · IA</article></div>
</section>
```

Une bande défilante rend les dates prioritaires mais complique la comparaison, l’accès clavier et la perception de la quantité d’événements. Les communautés restent secondaires et peu identifiables.

### C. Constellation de thèmes

```html
<section style="font:16px Barlow,sans-serif;background:#F5F7FD;padding:24px;color:#161519">
  <p style="color:#1E73BE">LES CONNEXIONS DE LA TECH À LOMÉ</p><h1>Nos communautés, nos idées</h1>
  <div style="position:relative;min-height:330px;background:#fff;border:1px solid #dfe4ed;padding:20px">
    <span style="position:absolute;left:43%;top:38%;background:#1E73BE;color:white;padding:20px;border-radius:50%">GDG Lomé</span>
    <span style="position:absolute;left:10%;top:15%;background:#DD3333;color:white;padding:16px;border-radius:50%">Cyber Togo</span>
    <span style="position:absolute;right:10%;top:16%;background:#EEEE22;padding:16px;border-radius:50%">Data Lomé</span>
    <span style="position:absolute;left:16%;bottom:12%;background:#11455F;color:white;padding:16px;border-radius:50%">Femmes & Code</span>
    <svg aria-label="Liens entre communautés et thèmes" style="position:absolute;inset:0;width:100%;height:100%"><path d="M20% 30% L50% 48% L80% 30% M25% 80% L50% 48%" stroke="#91DAFF" fill="none"/></svg>
  </div>
  <p>Les liens indiquent des thèmes partagés. Une liste accessible suit le graphique.</p>
</section>
```

Cette forme met les thèmes en avant, mais les positions deviennent vite ambiguës avec 10 à 14 communautés et nécessitent un équivalent textuel complet. Elle est mieux adaptée à une exploration secondaire.

### Choix recommandé : A, mosaïque éditoriale

La mosaïque donne une place distincte à une ou deux communautés actives, garde une lecture immédiate de l’ensemble, et accepte filtres et prochaine rencontre sans masquer les actions. Elle fonctionne naturellement sur mobile et dans les deux thèmes. Elle sera construite avec des liens et boutons HTML natifs, sans dépendance d’animation. Une couverture abstraite pourra être créée avec CSS/SVG déterministe aux couleurs d’accent, sans image présentée comme une photo. Sur les cartes, le monogramme remplace proprement un logo absent. La date et l’action restent visibles au toucher et au clavier, sans dépendre du survol.

## Fiche communauté proposée

Bandeau abstrait en aplats géométriques teintés avec l’accent de la communauté, logo officiel sourcé ou monogramme, nom, thèmes et bouton principal « Adhérer ». La fiche montre le nombre de membres, le rythme déclaré des rencontres, les prochains événements, puis une frise des événements passés. Les intervenants et médias n’apparaissent que s’ils existent et si leur consentement de publication est établi. Le badge conventionné s’affiche seulement si une convention active le justifie. Les « communautés proches » sont déterminées par le chevauchement de thèmes. Aucun nom de membre ne paraît publiquement sans consentement explicite ; le nombre seul reste public.

## Parcours d’adhésion proposé

1. La personne choisit « Adhérer ». Si elle n’a pas de session, elle passe par l’inscription ou la connexion déjà fournies par Better Auth et le passeport participant. Le retour après authentification reprend la communauté ciblée.
2. Elle répond, si elle le souhaite, à deux ou trois questions que la communauté a configurées, par exemple niveau, intérêts ou disponibilité. Les réponses ne sont visibles que des responsables autorisés.
3. Une adhésion libre devient membre immédiatement. En mode validé, la demande attend la décision d’un responsable. Un écran de confirmation explique les bénéfices activés : annonces d’événement, visibilité de membre uniquement si la personne l’accepte, et places prioritaires seulement si la communauté les propose.
4. Dans « Mon espace », la personne voit ses communautés et peut quitter chacune. Le responsable choisit le mode d’adhésion, consulte les demandes/membres, retire un membre et exporte la liste avec contrôle d’accès.

Je recommande de garder « Suivre » et « Adhérer » distincts. `SuiviCommunaute` est une préférence de notification légère déjà documentée dans le code comme « un email à chaque nouvel événement, rien d’autre ». La transformer en adhésion changerait silencieusement le sens du consentement. Le modèle d’adhésion sera donc séparé, avec état (en attente, membre, refusé), date, consentement d’affichage et réponses facultatives. Cette décision devra être inscrite dans `PASSATION.md` avant le lot de données, comme demandé.

## Données et lots envisagés après validation

- Lot données : étendre `Communaute` avec accent, couverture déterministe ou URL, fréquence, mode d’adhésion et questions; ajouter une relation d’adhésion dédiée et migration SQL additive. Conserver `SuiviCommunaute` pour les notifications. Ajouter une politique d’export et de retrait.
- Lot fiche : identité visuelle, compteur de membres sans identifiants, événements, intervenants, galerie conditionnelle et communautés proches.
- Lot annuaire : mosaïque, filtres par thème, indicateurs de membres, événement à venir et adhésion.
- Lot adhésion : actions serveur protégées, formulaire facultatif, modération des demandes, espace responsable et participant.
- Lot événements et agenda : accent/logo de communauté dans les affiches, format typé, états de capacité et repères « aujourd’hui »/« ce week-end ».
- Lot accueil : événements en composition éditoriale et mosaïque de communautés.

Chaque lot passera par lint et tests appropriés, puis inspection des pages en clair/sombre et ordinateur/mobile avec captures. Le mode `prefers-reduced-motion`, les contrastes AA, les textes alternatifs, les images `next/image` et les états sans média seront vérifiés.

## Communautés réelles à vérifier

Aucune nouvelle communauté n’est retenue à ce stade : l’outil de recherche web et l’accès réseau sont indisponibles dans cette session, donc les indices évoqués dans le brief ne constituent pas des preuves. Les quatre entrées de démonstration existantes sont bien présentes dans le script, mais leur activité et leurs logos ne sont pas vérifiés dans le cadre de cette proposition. Il faudra établir pour chaque ajout un lien officiel et une activité datée récente, puis consigner séparément les sources de logos. Les comptes responsables resteront fictifs. Les marques de communautés réelles resteront en démonstration jusqu’à obtention de leur accord avant mise en ligne réelle.

