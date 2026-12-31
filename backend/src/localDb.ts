import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PrismaClient } from "@prisma/client";
import { PrismaPGlite } from "pglite-prisma-adapter";

const MIGRATIONS = new URL("../prisma/migrations/", import.meta.url);

/** Postgres w procesie Node: w pamięci dla testów, w katalogu dla `npm run dev`. */
export async function openLocalDb(dataDir?: string) {
  const db = new PGlite(dataDir);
  await db.exec(
    "CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)",
  );
  const { rows } = await db.query<{ name: string }>(
    "SELECT name FROM _local_migrations",
  );
  const done = new Set(rows.map((r) => r.name));
  const names = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !done.has(e.name))
    .map((e) => e.name)
    .sort();
  for (const name of names) {
    const sql = readFileSync(
      new URL(`${name}/migration.sql`, MIGRATIONS),
      "utf8",
    );
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query("INSERT INTO _local_migrations VALUES ($1)", [name]);
    });
  }

  const prisma = new PrismaClient({ adapter: new PrismaPGlite(db) });
  return {
    prisma,
    close: async () => {
      await prisma.$disconnect();
      if (!db.closed) await db.close();
    },
  };
}
