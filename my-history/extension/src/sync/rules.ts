import type { Outcome } from "./types";
import type { Discovery } from "./wire";

/** Visits per request. Backends take up to 500; smaller requests fail less on poor links. */
export const BATCH_SIZE = 200;

export const discoveryEndpoint = (serverUrl: string) => `${serverUrl}/api/v1`;
export const devicesEndpoint = (serverUrl: string) => `${serverUrl}/api/v1/devices`;
export const deviceStateEndpoint = (serverUrl: string) => `${serverUrl}/api/v1/devices/me`;
export const visitsEndpoint = (serverUrl: string) => `${serverUrl}/api/v1/visits`;

/** What a signed answer means. `error` is the body's error code on a 4xx. */
export function outcomeOf(status: number, error: string | undefined): Outcome {
  if (status === 202) {
    return "pending";
  }
  if (status >= 200 && status < 300) {
    return "sent";
  }
  if (status === 403 && error === "pending") {
    return "pending";
  }
  if (status === 401 && error === "stale_timestamp") {
    return "retry";
  }
  if (status === 401 || status === 403) {
    return "refused";
  }
  if (status === 400 || status === 413 || status === 422) {
    return "rejected";
  }
  return "retry";
}

/** Whether a body is a backend's discovery document for a version this extension speaks. */
export function isDiscovery(body: unknown): body is Discovery {
  return (
    typeof body === "object" &&
    body !== null &&
    "api" in body &&
    body.api === "myhistory-sync" &&
    "version" in body &&
    body.version === 1
  );
}
