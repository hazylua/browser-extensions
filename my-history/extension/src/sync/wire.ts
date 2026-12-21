import type { PublicJwk } from "../device";
import type { Visit } from "../visits";
import type { DeviceInfo } from "./types";

export type Discovery = { api: "myhistory-sync"; version: 1 };

export type DeviceRegistration = { publicKey: PublicJwk; device: DeviceInfo };

export type DeviceState = { status: "pending" | "approved" };

export type VisitBatch = { device: DeviceInfo; visits: Visit[] };

export type ApiError = { error: string };
