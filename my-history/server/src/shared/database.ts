import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";

/**
 * A Drizzle client over a D1 database. D1 has no interactive transactions: a flow that must
 * write several statements together sends them as one `db.batch`, which D1 runs atomically.
 */
export type Database = DrizzleD1Database;

export function createDatabase(d1: D1Database): Database {
  return drizzle(d1, { casing: "snake_case" });
}

/**
 * Splits rows so each INSERT stays under D1's limit of 100 bound parameters per statement.
 * `columns` is how many values each row binds.
 */
export function inStatementSizedChunks<T>(rows: readonly T[], columns: number): T[][] {
  const size = Math.max(1, Math.floor(100 / columns));
  const chunks: T[][] = [];
  for (let start = 0; start < rows.length; start += size) {
    chunks.push(rows.slice(start, start + size));
  }
  return chunks;
}
