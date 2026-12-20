import { describe, expect, it } from "vitest";

import { formatSince, seriesFor } from "./format";

const now = new Date("2026-12-20T21:10:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

describe("formatSince", () => {
  it("says now under a minute", () => {
    expect(formatSince(ago(30_000), now, "en")).toBe("now");
  });
  it("counts minutes, hours and days", () => {
    expect(formatSince(ago(4 * 60_000), now, "en")).toBe("4 min. ago");
    expect(formatSince(ago(2 * 3_600_000), now, "en")).toBe("2 hr. ago");
    expect(formatSince(ago(24 * 3_600_000), now, "en")).toBe("yesterday");
  });
  it("gives the date past a week, with the year only when it differs", () => {
    expect(formatSince(new Date("2026-11-30T12:00:00Z"), now, "en")).toBe("Nov 30");
    expect(formatSince(new Date("2025-11-30T12:00:00Z"), now, "en")).toBe("Nov 30, 2025");
  });
});

describe("seriesFor", () => {
  it("gives consecutive ids different series and wraps after six", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(seriesFor)).toEqual([
      "series-1",
      "series-2",
      "series-3",
      "series-4",
      "series-5",
      "series-6",
      "series-1",
    ]);
  });
});
