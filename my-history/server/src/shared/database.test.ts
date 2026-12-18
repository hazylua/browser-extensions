import { expect, test } from "vitest";

import { inStatementSizedChunks } from "./database";

test("keeps every chunk within 100 bound values", () => {
  const rows = Array.from({ length: 25 }, (_, index) => index);
  const chunks = inStatementSizedChunks(rows, 11);
  expect(chunks.map((chunk) => chunk.length)).toEqual([9, 9, 7]);
  expect(chunks.flat()).toEqual(rows);
});

test("returns no chunks for no rows", () => {
  expect(inStatementSizedChunks([], 11)).toEqual([]);
});
