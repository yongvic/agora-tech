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
