import { exec } from "node:child_process";
import { promisify } from "node:util";
import { startPrismaDevServer } from "@prisma/dev";
import type { TestProject } from "vitest/node";

// Base Postgres éphémère (prisma dev, sans persistance), séparée de la base de développement.
// Les migrations du dépôt y sont appliquées telles qu'en production.
export default async function preparer(projet: TestProject) {
  const serveur = await startPrismaDevServer({
    name: "agora-tests",
    persistenceMode: "stateless",
    port: 51320,
    databasePort: 51321,
    shadowDatabasePort: 51322,
  });
  const url = serveur.database.connectionString;
  try {
    // Asynchrone : la base tourne dans ce processus, un appel bloquant l'empêcherait de répondre.
    await promisify(exec)("npx prisma migrate deploy", {
      env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, SHADOW_DATABASE_URL: serveur.shadowDatabase.connectionString },
    });
    // PGlite peut conserver le search_path entre connexions. Les deux serveurs
    // tournent hors des workers Vitest, où certaines suites remplacent fetch.
    const reprise = await startPrismaDevServer({
      name: "agora-tests-bom",
      persistenceMode: "stateless",
      port: 51324,
      databasePort: 51325,
      shadowDatabasePort: 51326,
    });
    projet.provide("urlBaseTest", url);
    projet.provide("urlBaseReprise", reprise.database.connectionString);
    projet.provide("urlBaseFantomeReprise", reprise.shadowDatabase.connectionString);
    return async () => {
      try {
        await reprise.close();
      } finally {
        await serveur.close();
      }
    };
  } catch (erreur) {
    await serveur.close();
    throw erreur;
  }
}

declare module "vitest" {
  export interface ProvidedContext {
    urlBaseTest: string;
    urlBaseReprise: string;
    urlBaseFantomeReprise: string;
  }
}
