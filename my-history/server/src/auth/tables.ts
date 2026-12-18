import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const sessions = sqliteTable("sessions", {
  tokenHash: text().primaryKey(),
  createdAt: integer({ mode: "timestamp_ms" }).notNull(),
  expiresAt: integer({ mode: "timestamp_ms" }).notNull(),
});

export const signInAttempts = sqliteTable(
  "sign_in_attempts",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    address: text(),
    succeeded: integer({ mode: "boolean" }).notNull(),
    attemptedAt: integer({ mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("sign_in_attempts_attempted_at_idx").on(table.attemptedAt)],
);
