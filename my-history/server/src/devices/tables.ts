import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const devices = sqliteTable(
  "devices",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    /** The key's RFC 7638 thumbprint, base64url: the MyHistory-Key header. */
    keyId: text().notNull().unique(),
    /** The public key as JWK JSON, with only kty, crv, x and y. */
    publicKey: text().notNull(),
    /** The pairing code, canonical (12 Crockford base32 characters, no dashes). */
    code: text().notNull().unique(),
    /** The owner's name for the browser, set when adding it. */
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
