import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { sql } from "drizzle-orm";
import { getPlatformProxy } from "wrangler";

import { createDatabase, type Database } from "./database";

/**
 * A local D1 database for integration tests, run by Wrangler's own D1 simulator in a fresh
 * folder, with every migration in drizzle/ applied. Call `dispose` when the file's tests end.
 */
export async function createTestDatabase(): Promise<{
  db: Database;
  dispose: () => Promise<void>;
}> {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "tools/cloudflare/wrangler.jsonc",
    persist: { path: mkdtempSync(join(tmpdir(), "my-history-d1-")) },
  });
  const db = createDatabase(proxy.env.DB);
  for (const file of readdirSync("drizzle")
    .filter((name) => name.endsWith(".sql"))
    .toSorted()) {
    for (const statement of readFileSync(join("drizzle", file), "utf8").split(
      "--> statement-breakpoint",
    )) {
      if (statement.trim() !== "") {
        await db.run(sql.raw(statement));
      }
    }
  }
  return { db, dispose: () => proxy.dispose() };
}

/** Empties every table, so each test starts from nothing. */
export async function resetDatabase(db: Database): Promise<void> {
  for (const table of ["visits", "devices", "sessions", "sign_in_attempts"]) {
    await db.run(sql.raw(`DELETE FROM ${table}`));
  }
}
