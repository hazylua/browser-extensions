import { describe, expect, test } from "vitest";

import {
  isSessionExpired,
  redirectAfterSignIn,
  SESSION_LIFETIME_MS,
  sessionExpiresAt,
  shouldExtendSession,
  signInBlockedUntil,
} from "./rules";

const now = new Date("2026-12-03T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("sessions", () => {
  test("expire a full lifetime after they start", () => {
    expect(sessionExpiresAt(now).getTime() - now.getTime()).toBe(SESSION_LIFETIME_MS);
  });

  test("count as expired from the expiry instant on", () => {
    expect(isSessionExpired({ expiresAt: now }, now)).toBe(true);
    expect(isSessionExpired({ expiresAt: new Date(now.getTime() + 1) }, now)).toBe(false);
  });

  test("are extended only once less than half the lifetime remains", () => {
    const fresh = { expiresAt: sessionExpiresAt(minutesAgo(60)) };
    const halfway = { expiresAt: new Date(now.getTime() + SESSION_LIFETIME_MS / 2 - 1) };

    expect(shouldExtendSession(fresh, now)).toBe(false);
    expect(shouldExtendSession(halfway, now)).toBe(true);
  });
});

describe("signInBlockedUntil", () => {
  const limit = { failures: 3, windowMs: 15 * 60_000 };

  test("leaves sign-in open below the limit", () => {
    expect(signInBlockedUntil([minutesAgo(1), minutesAgo(2)], limit, now)).toBeUndefined();
  });

  test("ignores failures older than the window", () => {
    const failures = [minutesAgo(1), minutesAgo(2), minutesAgo(15), minutesAgo(30)];

    expect(signInBlockedUntil(failures, limit, now)).toBeUndefined();
  });

  test("blocks at the limit until the oldest counted failure leaves the window", () => {
    const failures = [minutesAgo(1), minutesAgo(10), minutesAgo(5)];

    expect(signInBlockedUntil(failures, limit, now)).toEqual(
      new Date(minutesAgo(10).getTime() + limit.windowMs),
    );
  });

  test("over the limit, waits until few enough failures remain", () => {
    // Four failures with a limit of three: sign-in opens when the second-oldest ages out.
    const failures = [minutesAgo(12), minutesAgo(8), minutesAgo(4), minutesAgo(1)];

    expect(signInBlockedUntil(failures, limit, now)).toEqual(
      new Date(minutesAgo(8).getTime() + limit.windowMs),
    );
  });

  test("with no failures, stays open", () => {
    expect(signInBlockedUntil([], limit, now)).toBeUndefined();
  });
});

describe("redirectAfterSignIn", () => {
  test("keeps a path on this site, with its query", () => {
    expect(redirectAfterSignIn("/transactions?kind=expense")).toBe("/transactions?kind=expense");
  });

  test.each([
    ["missing", null],
    ["empty", ""],
    ["absolute URL", "https://evil.example/"],
    ["protocol-relative", "//evil.example/"],
    ["backslash host", "/\\evil.example/"],
    ["control character", "/\tevil"],
    ["the sign-in page", "/login?next=/reports"],
  ])("sends %s to the overview", (_, next) => {
    expect(redirectAfterSignIn(next)).toBe("/");
  });
});
