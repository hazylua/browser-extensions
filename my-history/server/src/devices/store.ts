import { and, count, desc, eq, lt, ne } from "drizzle-orm";

import type { Database } from "../shared/database";
import { devices } from "./tables";
import type { Device, DeviceInfo, PublicJwk } from "./types";

type Row = typeof devices.$inferSelect;

function toDevice(row: Row): Device {
  return { ...row, publicKey: JSON.parse(row.publicKey) as PublicJwk };
}

export async function findDeviceByKeyId(db: Database, keyId: string): Promise<Device | undefined> {
  const [row] = await db.select().from(devices).where(eq(devices.keyId, keyId));
  return row === undefined ? undefined : toDevice(row);
}

export async function insertPendingDevice(
  db: Database,
  values: { keyId: string; publicKey: PublicJwk; code: string; info: DeviceInfo; now: Date },
): Promise<void> {
  await db
    .insert(devices)
    .values({
      keyId: values.keyId,
      publicKey: JSON.stringify(values.publicKey),
      code: values.code,
      deviceId: values.info.id,
      browser: values.info.browser,
      browserVersion: values.info.browserVersion,
      account: values.info.account,
      status: "pending",
      createdAt: values.now,
    })
    // Two registrations of one key racing: the second is the same pending row.
    .onConflictDoNothing();
}

/** Deletes pending keys registered before `before`, and returns how many pending keys remain. */
export async function expirePending(db: Database, before: Date): Promise<number> {
  await db.delete(devices).where(and(eq(devices.status, "pending"), lt(devices.createdAt, before)));
  const [row] = await db
    .select({ count: count() })
    .from(devices)
    .where(eq(devices.status, "pending"));
  return row?.count ?? 0;
}

/** Approves the pending key with this code. Returns the device, or undefined when none waits. */
export async function approveByCode(
  db: Database,
  code: string,
  label: string | null,
  now: Date,
): Promise<Device | undefined> {
  const [row] = await db
    .update(devices)
    .set({ status: "approved", approvedAt: now, label })
    .where(and(eq(devices.code, code), eq(devices.status, "pending")))
    .returning();
  return row === undefined ? undefined : toDevice(row);
}

/** Revokes an approved device. Returns whether one was. */
export async function revokeDevice(db: Database, id: number, now: Date): Promise<boolean> {
  const rows = await db
    .update(devices)
    .set({ status: "revoked", revokedAt: now })
    .where(and(eq(devices.id, id), eq(devices.status, "approved")))
    .returning({ id: devices.id });
  return rows.length > 0;
}

/** Every device the owner added, newest first, revoked ones included. */
export async function listDevices(db: Database): Promise<Device[]> {
  const rows = await db
    .select()
    .from(devices)
    .where(ne(devices.status, "pending"))
    .orderBy(desc(devices.approvedAt), desc(devices.id));
  return rows.map(toDevice);
}

export async function countPending(db: Database): Promise<number> {
  const [row] = await db
    .select({ count: count() })
    .from(devices)
    .where(eq(devices.status, "pending"));
  return row?.count ?? 0;
}

/** Notes a batch from the device, with what it says about itself now. */
export function markDeviceUsed(db: Database, id: number, info: DeviceInfo, now: Date) {
  return db
    .update(devices)
    .set({
      lastUsedAt: now,
      deviceId: info.id,
      browser: info.browser,
      browserVersion: info.browserVersion,
      account: info.account,
    })
    .where(eq(devices.id, id));
}
