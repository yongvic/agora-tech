import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import pg from "pg";
import { expect, inject, it } from "vitest";
import { migrationAdhesions, verifierRepriseAdhesions } from "../scripts/reprise-adhesions.mjs";

const lancer = promisify(execFile);

it("reprend le vrai SQL avec BOM, refuse un schéma partiel et ne rejoue pas après succès", async () => {
  const dossier = await mkdtemp(join(tmpdir(), "agora-reprise-"));
  const schema = "test_reprise_adhesions";
  const url = new URL(inject("urlBaseReprise"));
  url.searchParams.set("schema", schema);
  const env = { ...process.env, AGORA_DEMO: "0", VERCEL_ENV: "", DATABASE_URL: url.href, DATABASE_URL_UNPOOLED: url.href, SHADOW_DATABASE_URL: inject("urlBaseFantomeReprise") };
  const db = new pg.Client({ connectionString: url.href });
  try {
    await db.connect();
    await cp("prisma", dossier, { recursive: true });
    const config = join(dossier, "prisma.config.mjs");
    await writeFile(config, `export default { schema: "./schema.prisma", migrations: { path: "./migrations" }, datasource: { url: process.env.DATABASE_URL } };`);
    const sql = join(dossier, "migrations", migrationAdhesions, "migration.sql");
    // Vercel exécute les fichiers LF du dépôt, indépendamment du checkout Windows local.
    const courant = Buffer.from((await readFile(sql, "utf8")).replaceAll("\r\n", "\n"));
    await writeFile(sql, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), courant]));
    const cli = join(process.cwd(), "node_modules", "prisma", "build", "index.js");
    await expect(lancer(process.execPath, [cli, "migrate", "deploy", "--config", config], { env, timeout: 90_000 })).rejects.toThrow(/42601/);
    const { rows: echecs } = await db.query(`SELECT checksum, applied_steps_count, logs FROM "${schema}"."_prisma_migrations" WHERE migration_name = $1`, [migrationAdhesions]);
    expect(echecs[0]).toMatchObject({
      checksum: "effcd150cdd1587bdd13656bd7f90948ac34ca40b989664bbfff56a6c9a88174",
      applied_steps_count: 0,
      logs: expect.stringMatching(/syntax error at or near/),
    });
    await expect(verifierRepriseAdhesions(db, schema)).resolves.toBe(true);
    await db.query(`CREATE TYPE "${schema}"."ModeAdhesion" AS ENUM ('libre', 'validation')`);
    await expect(verifierRepriseAdhesions(db, schema)).rejects.toThrow(/partiellement modifié/);
    await db.query(`DROP TYPE "${schema}"."ModeAdhesion"`);
    await expect(lancer(process.execPath, ["scripts/migrer.mjs"], { env, timeout: 90_000 })).resolves.toMatchObject({ stdout: expect.stringContaining("Reprise") });
    await expect(lancer(process.execPath, ["scripts/migrer.mjs"], { env, timeout: 90_000 })).resolves.toMatchObject({ stdout: expect.not.stringContaining("Reprise") });
    const { rows } = await db.query(`SELECT finished_at, rolled_back_at FROM "${schema}"."_prisma_migrations" WHERE migration_name = $1`, [migrationAdhesions]);
    expect(rows).toHaveLength(2);
    expect(rows.filter(r => r.finished_at)).toHaveLength(1);
    expect(rows.filter(r => r.rolled_back_at)).toHaveLength(1);
  } finally {
    try {
      await db.end();
    } finally {
      await rm(dossier, { recursive: true, force: true });
    }
  }
}, 285_000);
