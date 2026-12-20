/**
 * The few IndexedDB calls the extension needs, as promises. IndexedDB holds what doesn't fit
 * storage.local well: the visit log, which grows to tens of megabytes, and the device's signing
 * key, which is a CryptoKey that only IndexedDB can store without exporting it.
 */

/** Opens a database, running `upgrade` when its version is new to this profile. */
export function openDatabase(
  name: string,
  version: number,
  upgrade: (db: IDBDatabase, oldVersion: number) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.addEventListener("upgradeneeded", (event) => upgrade(request.result, event.oldVersion));
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

/** Resolves once a transaction commits, rejects if it aborts. */
export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve());
    transaction.addEventListener("abort", () =>
      reject(transaction.error ?? new Error("transaction aborted")),
    );
    transaction.addEventListener("error", () => reject(transaction.error));
  });
}
