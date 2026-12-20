import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const visits = sqliteTable(
  "visits",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    url: text().notNull(),
    visitedAt: integer({ mode: "timestamp_ms" }).notNull(),
    timeZone: text().notNull(),
    browser: text().notNull(),
    browserVersion: text().notNull(),
    account: text(),
    deviceId: text().notNull(),
    ip: text(),
    // The devices row that sent it. Not a foreign key: nothing deletes approved devices.
    deviceRef: integer().notNull(),
    receivedAt: integer({ mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("visits_visited_at_idx").on(table.visitedAt, table.id),
    index("visits_device_idx").on(table.deviceId),
    index("visits_account_idx").on(table.account),
    // A retried batch is stored once (api/sync.md).
    uniqueIndex("visits_device_time_url_unique").on(table.deviceRef, table.visitedAt, table.url),
  ],
);
