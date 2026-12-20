import type { PublicJwk } from "../device";
import type { Visit } from "../visits";
import type { DeviceInfo } from "./types";

/**
 * The sync API's bodies, as api/sync.md defines them. Any backend that follows that document
 * works with the extension.
 */

/** GET <server>/api/v1: who the backend is. */
export type Discovery = { api: "myhistory-sync"; version: 1 };

/** POST <server>/api/v1/devices: asks the backend to add this browser. */
export type DeviceRegistration = { publicKey: PublicJwk; device: DeviceInfo };

/** The answer to a registration or to GET <server>/api/v1/devices/me. */
export type DeviceState = { status: "pending" | "approved" };

/** POST <server>/api/v1/visits. */
export type VisitBatch = { device: DeviceInfo; visits: Visit[] };

/** The body of every 4xx answer. */
export type ApiError = { error: string };
