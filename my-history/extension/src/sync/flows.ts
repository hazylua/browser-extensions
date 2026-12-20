import {
  forgetDeviceKeys,
  publicJwkOf,
  readDeviceKeys,
  readPairing,
  writePairing,
  type Pairing,
} from "../device";
import { deleteVisitsThrough, listVisitsAfter } from "../visits";
import { err, ok, type Result } from "../shared/result";
import { fetchDiscovery, signedCall, type Answer } from "./client";
import {
  BATCH_SIZE,
  devicesEndpoint,
  deviceStateEndpoint,
  discoveryEndpoint,
  isDiscovery,
  outcomeOf,
  visitsEndpoint,
} from "./rules";
import { readSentThrough, readStatus, writeSentThrough, writeStatus } from "./store";
import type { DeviceInfo, Outcome } from "./types";
import type { DeviceRegistration, VisitBatch } from "./wire";

/** Every call that sends visits or changes the pairing runs through this chain, one at a time. */
let syncWork: Promise<unknown> = Promise.resolve();

function serialized<T>(work: () => Promise<T>): Promise<T> {
  const next = syncWork.then(work, work);
  syncWork = next.catch(() => undefined);
  return next;
}

function outcomeOfAnswer(answer: Answer): Outcome {
  if (answer.kind === "unreachable") {
    return "retry";
  }
  const error =
    typeof answer.body === "object" && answer.body !== null && "error" in answer.body
      ? String(answer.body.error)
      : undefined;
  return outcomeOf(answer.status, error);
}

/** The pairing as an outcome leaves it. Outcomes that say nothing about the pairing keep it. */
function pairingAfter(pairing: Pairing, outcome: Outcome): Pairing {
  switch (outcome) {
    case "sent":
      return { ...pairing, status: "approved" };
    case "pending":
      return { ...pairing, status: "pending" };
    case "refused":
      return { ...pairing, status: "revoked" };
    default:
      return pairing;
  }
}

async function note(outcome: Outcome, now: number): Promise<void> {
  const previous = await readStatus();
  await writeStatus({
    lastAttemptAt: now,
    lastOutcome: outcome,
    lastSentAt: outcome === "sent" ? now : previous.lastSentAt,
  });
}

export type ConnectError = "unreachable" | "not_a_backend" | Outcome;

/**
 * Connects this browser to a backend: checks the address answers the sync API, then asks the
 * backend to add this browser's key. Everything in the local log is sent once the
 * backend's owner adds the code. Returns how the backend answered the registration.
 */
export function connect(
  serverUrl: string,
  device: DeviceInfo,
  now: () => number,
): Promise<Result<Pairing, ConnectError>> {
  return serialized(async () => {
    const discovery = await fetchDiscovery(discoveryEndpoint(serverUrl));
    if (discovery === undefined) {
      return err("unreachable");
    }
    if (!isDiscovery(discovery)) {
      return err("not_a_backend");
    }
    const keys = await readDeviceKeys();
    const registration: DeviceRegistration = { publicKey: await publicJwkOf(keys), device };
    const answer = await signedCall(
      keys,
      { method: "POST", url: devicesEndpoint(serverUrl), payload: registration },
      now,
    );
    const outcome = outcomeOfAnswer(answer);
    await note(outcome, now());
    if (outcome !== "sent" && outcome !== "pending") {
      return err(outcome);
    }
    const pairing: Pairing = {
      serverUrl,
      status: outcome === "sent" ? "approved" : "pending",
    };
    await writePairing(pairing);
    await writeSentThrough(0);
    return ok(pairing);
  });
}

/**
 * Stops syncing and drops this browser's key, so connecting again shows a new code. The local
 * log stays, and so does the backend's copy.
 */
export function disconnect(): Promise<void> {
  return serialized(async () => {
    await writePairing(undefined);
    await forgetDeviceKeys();
  });
}

/** Asks a backend whose owner hasn't added the code yet whether they have. */
async function checkPending(pairing: Pairing, keys: CryptoKeyPair, now: () => number) {
  const answer = await signedCall(
    keys,
    { method: "GET", url: deviceStateEndpoint(pairing.serverUrl) },
    now,
  );
  let outcome = outcomeOfAnswer(answer);
  if (
    outcome === "sent" &&
    answer.kind === "answered" &&
    (answer.body as { status?: unknown } | undefined)?.status === "pending"
  ) {
    outcome = "pending";
  }
  await writePairing(pairingAfter(pairing, outcome));
  await note(outcome, now());
  return outcome;
}

/**
 * Sends the visits the backend doesn't have yet, oldest first, a batch at a time, until none are
 * left or a batch doesn't go through. With `keepLocal` off, visits leave the local log once the
 * backend has them. Returns the last outcome, or undefined when nothing was to do.
 */
export function syncNow(
  device: DeviceInfo,
  options: { keepLocal: boolean },
  now: () => number,
): Promise<Outcome | undefined> {
  return serialized(async () => {
    let pairing = await readPairing();
    if (pairing === undefined || pairing.status === "revoked") {
      return undefined;
    }
    const keys = await readDeviceKeys();
    if (pairing.status === "pending") {
      const outcome = await checkPending(pairing, keys, now);
      if (outcome !== "sent") {
        return outcome;
      }
      pairing = { ...pairing, status: "approved" };
    }
    let outcome: Outcome | undefined;
    for (;;) {
      const sentThrough = await readSentThrough();
      const visits = await listVisitsAfter(sentThrough, BATCH_SIZE);
      const last = visits.at(-1);
      if (last === undefined) {
        return outcome;
      }
      const batch: VisitBatch = {
        device,
        visits: visits.map(({ url, visitedAt, timeZone }) => ({ url, visitedAt, timeZone })),
      };
      const answer = await signedCall(
        keys,
        { method: "POST", url: visitsEndpoint(pairing.serverUrl), payload: batch },
        now,
      );
      outcome = outcomeOfAnswer(answer);
      await note(outcome, now());
      if (outcome !== "sent" && outcome !== "rejected") {
        await writePairing(pairingAfter(pairing, outcome));
        return outcome;
      }
      // A rejected batch can't go through by sending it again, so it is skipped like a sent one.
      await writeSentThrough(last.id);
      if (!options.keepLocal && outcome === "sent") {
        await deleteVisitsThrough(last.id);
      }
    }
  });
}
