import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const keys = sqliteTable("keys", {
  id: integer().primaryKey({ autoIncrement: true }),
  label: text().notNull(),
  /** SHA-256 of the key, hex. */
  hash: text().notNull().unique(),
  createdAt: integer({ mode: "timestamp_ms" }).notNull(),
  lastUsedAt: integer({ mode: "timestamp_ms" }),
  revokedAt: integer({ mode: "timestamp_ms" }),
});
