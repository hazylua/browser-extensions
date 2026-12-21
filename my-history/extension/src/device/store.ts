import { browser } from "wxt/browser";

import { openDatabase, requestResult, transactionDone } from "../shared/idb";
import { generateDeviceKeys } from "./keys";
import type { Pairing } from "./types";

const DATABASE = "my-history-device";
const KEYS = "keys";
const DEVICE_KEYS = "device";
const PAIRING_KEY = "pairing";

let opened: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  opened ??= openDatabase(DATABASE, 1, (db) => db.createObjectStore(KEYS));
  return opened;
}

export async function readDeviceKeys(): Promise<CryptoKeyPair> {
  const db = await database();
  const stored = (await requestResult(
    db.transaction(KEYS, "readonly").objectStore(KEYS).get(DEVICE_KEYS),
  )) as CryptoKeyPair | undefined;
  if (stored !== undefined) {
    return stored;
  }
  const created = await generateDeviceKeys();
  const transaction = db.transaction(KEYS, "readwrite");
  transaction.objectStore(KEYS).add(created, DEVICE_KEYS);
  try {
    await transactionDone(transaction);
    return created;
  } catch {
    return readDeviceKeys();
  }
}

export async function forgetDeviceKeys(): Promise<void> {
  const transaction = (await database()).transaction(KEYS, "readwrite");
  transaction.objectStore(KEYS).delete(DEVICE_KEYS);
  await transactionDone(transaction);
}

export async function readPairing(): Promise<Pairing | undefined> {
  return (await browser.storage.local.get(PAIRING_KEY))[PAIRING_KEY] as Pairing | undefined;
}

export async function writePairing(pairing: Pairing | undefined): Promise<void> {
  if (pairing === undefined) {
    await browser.storage.local.remove(PAIRING_KEY);
  } else {
    await browser.storage.local.set({ [PAIRING_KEY]: pairing });
  }
}
