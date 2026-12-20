import type { Database } from "../shared/database";
import { err, ok, type Result } from "../shared/result";
import { isFreshTimestamp, PENDING_LIMIT, PENDING_TTL_MS, signingInput } from "./rules";
import { codeOf, sha256Base64Url, thumbprintOf, verifySignature } from "./signatures";
import { expirePending, findDeviceByKeyId, insertPendingDevice } from "./store";
import type { AuthError, Device, DeviceStatus, PublicJwk, SignedRequest } from "./types";
import type { Registration } from "./wire";

/** Whether a request is signed by `key`, by the sync API's rules. */
async function isSignedBy(request: SignedRequest, key: PublicJwk): Promise<boolean> {
  if (request.timestamp === null || request.signature === null) {
    return false;
  }
  const input = signingInput({
    method: request.method,
    path: request.path,
    timestamp: request.timestamp,
    bodyHash: sha256Base64Url(request.body),
  });
  return verifySignature(key, input, request.signature);
}

/**
 * The device that signed a request. Checks the timestamp first, so a stale request costs no
 * database lookup.
 */
export async function authenticate(
  db: Database,
  request: SignedRequest,
  now: Date,
): Promise<Result<Device, AuthError>> {
  if (!isFreshTimestamp(request.timestamp, now)) {
    return err("stale_timestamp");
  }
  const device = request.keyId === null ? undefined : await findDeviceByKeyId(db, request.keyId);
  if (device === undefined) {
    return err("unknown_key");
  }
  return (await isSignedBy(request, device.publicKey)) ? ok(device) : err("bad_signature");
}

export type RegisterError = AuthError | "too_many_pending";

/**
 * Registers a browser's key, signed by that key. A new key becomes pending until the owner adds
 * its code; a known one answers its status. Returns the status.
 */
export async function registerDevice(
  db: Database,
  request: SignedRequest,
  registration: Registration,
  now: Date,
): Promise<Result<DeviceStatus, RegisterError>> {
  if (!isFreshTimestamp(request.timestamp, now)) {
    return err("stale_timestamp");
  }
  const keyId = thumbprintOf(registration.publicKey);
  if (request.keyId !== keyId) {
    return err("unknown_key");
  }
  if (!(await isSignedBy(request, registration.publicKey))) {
    return err("bad_signature");
  }
  const known = await findDeviceByKeyId(db, keyId);
  if (known !== undefined) {
    return ok(known.status);
  }
  if ((await expirePending(db, new Date(now.getTime() - PENDING_TTL_MS))) >= PENDING_LIMIT) {
    return err("too_many_pending");
  }
  await insertPendingDevice(db, {
    keyId,
    publicKey: registration.publicKey,
    code: codeOf(registration.publicKey),
    info: registration.device,
    now,
  });
  return ok("pending");
}
