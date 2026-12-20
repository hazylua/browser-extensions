import { and, desc, eq, isNotNull, lt, sql, type SQL } from "drizzle-orm";

import { inStatementSizedChunks, type Database } from "../shared/database";
import { visits } from "./tables";
import type { FilterOptions, NewVisit, Visit, VisitFilter } from "./types";

const VISIT_COLUMNS = 11;

/** INSERT statements for the rows, sized for D1, for the caller to run in one batch. */
export function insertVisits(db: Database, rows: readonly NewVisit[]) {
  return inStatementSizedChunks(rows, VISIT_COLUMNS).map((chunk) =>
    db.insert(visits).values(chunk).onConflictDoNothing().returning({ id: visits.id }),
  );
}

/** `%`, `_` and the escape itself match literally in a LIKE pattern built from user text. */
function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

/**
 * Visits matching the filter, newest first by when they were stored (id), at most `limit`.
 * Paging by id keeps a page stable while new visits arrive.
 */
export function listVisits(db: Database, filter: VisitFilter, limit: number): Promise<Visit[]> {
  const conditions: SQL[] = [];
  if (filter.search) {
    conditions.push(sql`${visits.url} LIKE ${containsPattern(filter.search)} ESCAPE '\\'`);
  }
  if (filter.account) {
    conditions.push(eq(visits.account, filter.account));
  }
  if (filter.deviceId) {
    conditions.push(eq(visits.deviceId, filter.deviceId));
  }
  if (filter.beforeId !== undefined) {
    conditions.push(lt(visits.id, filter.beforeId));
  }
  return db
    .select()
    .from(visits)
    .where(and(...conditions))
    .orderBy(desc(visits.id))
    .limit(limit);
}

export async function countVisits(db: Database): Promise<number> {
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(visits);
  return row?.count ?? 0;
}

export async function listFilterOptions(db: Database): Promise<FilterOptions> {
  const [accounts, devices] = await Promise.all([
    db
      .selectDistinct({ account: visits.account })
      .from(visits)
      .where(isNotNull(visits.account))
      .orderBy(visits.account),
    db
      .select({ deviceId: visits.deviceId, browser: sql<string>`max(${visits.browser})` })
      .from(visits)
      .groupBy(visits.deviceId)
      .orderBy(visits.deviceId),
  ]);
  return {
    accounts: accounts.flatMap((row) => (row.account === null ? [] : [row.account])),
    devices,
  };
}
