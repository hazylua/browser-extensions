import { openDatabase, requestResult, transactionDone } from "../shared/idb";
import { matchesSearch } from "./rules";
import type { StoredVisit, Visit, VisitQuery } from "./types";

const DATABASE = "my-history";
const VISITS = "visits";
const BY_TIME = "visitedAt";

let opened: Promise<IDBDatabase> | undefined;

function database(): Promise<IDBDatabase> {
  opened ??= openDatabase(DATABASE, 1, (db) => {
    const visits = db.createObjectStore(VISITS, { keyPath: "id", autoIncrement: true });
    visits.createIndex(BY_TIME, "visitedAt");
  });
  return opened;
}

async function store(mode: IDBTransactionMode) {
  const transaction = (await database()).transaction(VISITS, mode);
  return { visits: transaction.objectStore(VISITS), done: transactionDone(transaction) };
}

export async function addVisits(visits: readonly Visit[]): Promise<void> {
  const { visits: target, done } = await store("readwrite");
  for (const visit of visits) {
    target.add({ ...visit });
  }
  await done;
}

export async function countVisits(): Promise<number> {
  const { visits } = await store("readonly");
  return requestResult(visits.count());
}

export async function countVisitsAfter(afterId: number): Promise<number> {
  const { visits } = await store("readonly");
  return requestResult(visits.count(IDBKeyRange.lowerBound(afterId, true)));
}

export async function listVisitsAfter(afterId: number, limit: number): Promise<StoredVisit[]> {
  const { visits } = await store("readonly");
  return requestResult(
    visits.getAll(IDBKeyRange.lowerBound(afterId, true), limit) as IDBRequest<StoredVisit[]>,
  );
}

export async function listVisits(query: VisitQuery): Promise<StoredVisit[]> {
  const { visits } = await store("readonly");
  const range = query.beforeId === undefined ? null : IDBKeyRange.upperBound(query.beforeId, true);
  const found: StoredVisit[] = [];
  return new Promise((resolve, reject) => {
    const request = visits.openCursor(range, "prev");
    request.addEventListener("error", () => reject(request.error));
    request.addEventListener("success", () => {
      const cursor = request.result;
      if (cursor === null) {
        resolve(found);
        return;
      }
      const visit = cursor.value as StoredVisit;
      if (matchesSearch(visit.url, query.search)) {
        found.push(visit);
      }
      if (found.length >= query.limit) {
        resolve(found);
        return;
      }
      cursor.continue();
    });
  });
}

export async function deleteVisitsBefore(visitedAt: number): Promise<void> {
  const { visits, done } = await store("readwrite");
  const index = visits.index(BY_TIME);
  const request = index.openKeyCursor(IDBKeyRange.upperBound(visitedAt, true));
  request.addEventListener("success", () => {
    const cursor = request.result;
    if (cursor !== null) {
      visits.delete(cursor.primaryKey);
      cursor.continue();
    }
  });
  await done;
}

export async function deleteOldestVisits(count: number): Promise<void> {
  if (count <= 0) {
    return;
  }
  const { visits, done } = await store("readwrite");
  let left = count;
  const request = visits.openKeyCursor();
  request.addEventListener("success", () => {
    const cursor = request.result;
    if (cursor !== null && left > 0) {
      visits.delete(cursor.primaryKey);
      left -= 1;
      cursor.continue();
    }
  });
  await done;
}

export async function deleteVisitsThrough(id: number): Promise<void> {
  const { visits, done } = await store("readwrite");
  visits.delete(IDBKeyRange.upperBound(id));
  await done;
}

export async function deleteVisit(id: number): Promise<void> {
  const { visits, done } = await store("readwrite");
  visits.delete(id);
  await done;
}

export async function restoreVisit(visit: StoredVisit): Promise<void> {
  const { visits, done } = await store("readwrite");
  visits.put({ ...visit });
  await done;
}

export async function clearVisits(): Promise<void> {
  const { visits, done } = await store("readwrite");
  visits.clear();
  await done;
}
