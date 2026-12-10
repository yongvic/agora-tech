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
  // Asynchrone : la base tourne dans ce processus, un appel bloquant l'empêcherait de répondre.
  await promisify(exec)("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
  });
  projet.provide("urlBaseTest", url);
  return async () => {
    await serveur.close();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    urlBaseTest: string;
  }
}
