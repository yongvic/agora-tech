# Agora Tech

La place des communautés tech de Lomé, avec l'Institut français du Togo : événements accueillis à l'IFT, communautés, passeport participant et mesure d'impact.

**Démo en ligne : https://agora-tech-umber.vercel.app**

Projet open source. Documents de conception dans le dossier parent : `PASSATION.md`, `PLAN_TECHNIQUE.md`, `MODELE_DONNEES.md`, `PARCOURS.md`, `ECRANS.md`.

## Pile technique

- Next.js 16 (TypeScript, App Router), hébergé sur Vercel
- Neon (Postgres) via Prisma 7
- Better Auth (email + mot de passe, rôles)
- Tailwind CSS 4, polices Barlow et Barlow Condensed

## Démarrer en local

1. Installer les dépendances :
   ```
   npm install
   ```
2. Copier `.env.example` en `.env` et le remplir :
   - `DATABASE_URL` : une branche Neon de test, ou une base locale lancée avec `npx prisma dev` (l'URL s'affiche au démarrage) ;
   - `BETTER_AUTH_SECRET` : une chaîne aléatoire (la commande est donnée dans le fichier) ;
   - `BETTER_AUTH_URL` : `http://localhost:3000`.
3. Créer les tables :
   ```
   npm run db:migrate
   ```
4. Lancer le site :
   ```
   npm run dev
   ```
5. Créer un compte sur `/inscription`, puis le passer admin IFT :
   ```
   npm run promouvoir -- email@exemple.org admin_ift
   ```

## Rôles

| Rôle | Espace | Comment l'obtenir |
|---|---|---|
| `participant` | `/mon-espace` | Par défaut à l'inscription |
| `responsable` | `/communaute` | Donné par l'admin IFT |
| `partenaire` | `/partenaire` | Donné par l'admin IFT |
| `admin_ift` | `/admin` | Script `promouvoir`, ou un autre admin |

Le rôle ne peut jamais être choisi à l'inscription ni modifié par l'utilisateur lui-même. Chaque page protégée vérifie le rôle côté serveur (`src/lib/session.ts`) ; le proxy (`src/proxy.ts`) ne fait qu'une vérification rapide de présence de session.

## Mettre en ligne (Vercel + Neon)

1. Sur Vercel, « Add New Project » puis importer ce dépôt GitHub.
2. Dans le projet Vercel, onglet « Storage » : créer une base **Neon** et la relier au projet. Vercel ajoute alors `DATABASE_URL` et `DATABASE_URL_UNPOOLED`.
3. Ajouter les variables `BETTER_AUTH_SECRET` (chaîne aléatoire) et `BETTER_AUTH_URL` (adresse publique du site, ex. `https://agora-tech.vercel.app`).
4. Déployer. Le script `build` applique les migrations (`prisma migrate deploy`) avant de construire le site.
5. Créer son compte sur `/inscription`, puis le passer admin IFT en lançant en local, avec `DATABASE_URL` pointant vers Neon : `npm run promouvoir -- email@exemple.org admin_ift`.

En local, `npm run build:local` construit sans toucher aux migrations.

### Mesure d’audience

Activer **Analytics** dans chacun des deux projets Vercel (`agora-tech` et `agora-tech-demo`), puis déployer. Visiter chaque site et naviguer vers une autre page publique pour vérifier les vues dans son tableau de bord. Si aucune vue ne s’affiche, vérifier que le navigateur ne bloque pas la collecte.

Le composant utilise la variable système `VERCEL_ENV` : les déploiements de production du site principal et de la démo en ligne sont mesurés. Les aperçus, le développement local, les espaces connectés et les liens privés sont exclus ; les paramètres et ancres des URL ne sont pas transmis.

### Affiches d'événements

- **Stockage** : Vercel Blob, un espace public par site (`agora-tech-affiches` pour la production, `agora-tech-demo-affiches` pour la démo). Vercel ajoute lui-même `BLOB_READ_WRITE_TOKEN`. Sans ce jeton, l'étape « Affiche » n'apparaît pas.
- **Lecture par l'IA** (préremplissage de la demande de salle) : ajouter `GEMINI_API_KEY` (clé gratuite sur aistudio.google.com) dans les réglages Vercel, puis redéployer. Le script `scripts/gemini.ps1` le fait pour toi (clé vérifiée, écrite dans `.env` et dans Vercel, redéploiement). Modèles essayés dans l'ordre : `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-4-hydrogen` ; quand l'un a atteint son quota (ou est retiré, en panne, trop lent), le suivant prend le relais, et le modèle épuisé est mis de côté 10 minutes. Liste réglable par `GEMINI_MODELES` (séparée par des virgules). Sans clé, l'affiche s'envoie quand même et la fiche se remplit à la main.
- En local, `.env.local` ne doit contenir que le jeton de l'espace **démo**, jamais celui de la production.


Affiches du site de démonstration : `node scripts/affiches-demo.mjs` les dessine (une par événement de `scripts/donnees-demo.mjs`, aux couleurs de chaque communauté, sans date puisque les dates de la démo bougent chaque nuit) et les dépose sous des noms fixes dans l'espace Blob de la **démo** (jeton de `.env.local`). À relancer seulement si l'on ajoute ou renomme un événement de démo ; `--local` dessine sans déposer (dossier `AFFICHES_SORTIE`).

## Démonstration

**En local** : `npm run demo` lance une base séparée remplie de données réalistes et le site sur `http://localhost:3100` (`npm run demo -- --neuf` pour repartir de zéro). Aucun email n'est envoyé, rien n'est écrit dans Notion.

**En ligne** : https://agora-tech-demo.vercel.app, un second projet Vercel (`agora-tech-demo`), sur le même dépôt, avec sa propre base. La variable `AGORA_DEMO=1` en fait un site de démonstration :

- bandeau « Site de démonstration » sur toutes les pages, pages non indexées par les moteurs de recherche ;
- comptes de test proposés sur `/connexion` (admin, responsable, participant, partenaire ; mot de passe `agora-demo-2026`) ;
- jamais d'email envoyé ni d'écriture dans Notion, même si ces identifiants y étaient saisis par erreur ;
- données remises à zéro à chaque déploiement et chaque nuit à 3 h (cron `/api/demo/reinitialiser`), avec des dates toujours à venir ;
- garde-fou : la remise à zéro refuse de vider une base qui contient un compte réel (une base qui n'a pas `admin@demo.test`).

Mise en place :

1. Créer une base séparée : `vercel integration add neon` dans le projet de démo (c'est ce qui a été fait), ou une branche Neon. Ne jamais réutiliser l'adresse de la base de production.
2. Sur Vercel, « Add New Project », importer à nouveau ce dépôt, nommer le projet `agora-tech-demo`.
3. Variables du projet : `DATABASE_URL` et `DATABASE_URL_UNPOOLED` (branche `demo`), `BETTER_AUTH_SECRET` (nouvelle chaîne aléatoire), `BETTER_AUTH_URL` (adresse du site de démo, ex. `https://agora-tech-demo.vercel.app`), `CRON_SECRET` (chaîne aléatoire), `AGORA_DEMO=1`. **Ne pas** y mettre les variables Gmail, Notion ni Google.
4. Déployer : le build applique les migrations puis remplit la base.

## Structure

```
prisma/              schéma de la base et migrations
scripts/             outils en ligne de commande (promotion de rôle)
src/app/             pages : accueil, (auth) connexion/inscription, espaces par rôle, admin
src/components/      composants du système visuel
src/lib/             base de données, authentification, session, rôles, validation
```

Ne jamais publier le fichier `.env` ni de police sous licence fermée dans ce dépôt.

## Licence

Code open source sous licence MIT (voir `LICENSE`).

## Logo

Source unique : `src/lib/marque.ts` (symbole bleu IFT #1E73BE, lettres de la couleur du texte). Fichiers prêts à l'emploi dans `marque/` (`logo-fond-sombre.svg`, `logo-fond-clair.svg`, `symbole.svg`), régénérés par `node scripts/marque.mjs`. Icônes du site : `node scripts/icones.mjs`.

## Photographies de l’accueil

Photos d’illustration, et non des prises de vue à l’IFT. Pour les remplacer, conserver les noms de fichiers et le format paysage 3:2.

- `public/rencontres.webp` : [photo](https://images.unsplash.com/photo-1531482615713-2afd69097998) sous [licence Unsplash](https://unsplash.com/license).
- `public/atelier.webp` : [Zeal Creative Studios, atelier à Accra](https://www.pexels.com/photo/focused-students-in-it-workshop-in-accra-33920044/), [licence Pexels](https://www.pexels.com/license/).
