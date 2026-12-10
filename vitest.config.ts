import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const ici = (chemin: string) => fileURLToPath(new URL(chemin, import.meta.url));

// Tests du domaine (src/lib) sur une vraie base Postgres éphémère, lancée par tests/setup/global.ts.
// Les modules propres à Next (cache, after, server-only) sont remplacés par des stubs sans effet.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: `${ici("./src/")}$1` },
      { find: /^server-only$/, replacement: ici("./tests/stubs/vide.ts") },
      { find: /^next\/cache$/, replacement: ici("./tests/stubs/next-cache.ts") },
      { find: /^next\/server$/, replacement: ici("./tests/stubs/next-server.ts") },
    ],
  },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/setup/global.ts"],
    setupFiles: ["tests/setup/env.ts"],
    // Une seule base partagée : les fichiers passent l'un après l'autre, dans un seul processus qui garde
    // le même client Prisma (la base de test PGlite supporte mal les connexions coupées par un processus qui s'arrête).
    fileParallelism: false,
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    isolate: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
