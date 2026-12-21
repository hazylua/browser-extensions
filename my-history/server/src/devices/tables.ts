import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const devices = sqliteTable(
  "devices",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    keyId: text().notNull().unique(),
    publicKey: text().notNull(),
    code: text().notNull().unique(),
    label: text(),
    deviceId: text().notNull(),
    browser: text().notNull(),
    browserVersion: text().notNull(),
    account: text(),
    status: text({ enum: ["pending", "approved", "revoked"] }).notNull(),
    createdAt: integer({ mode: "timestamp_ms" }).notNull(),
    approvedAt: integer({ mode: "timestamp_ms" }),
    lastUsedAt: integer({ mode: "timestamp_ms" }),
    revokedAt: integer({ mode: "timestamp_ms" }),
  },
  (table) => [index("devices_status_created_idx").on(table.status, table.createdAt)],
);
