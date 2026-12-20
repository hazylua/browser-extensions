import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";

import type { Database } from "../shared/database";
import { createTestDatabase, resetDatabase } from "../shared/test-database";
import { authenticate, signIn, signOut } from "./flows";
import { hashPassword } from "./password";
import { SESSION_LIFETIME_MS, SIGN_IN_LIMITS } from "./rules";
import { findSession, insertSignInAttempt } from "./store";
import { hashSessionToken } from "./tokens";

let db: Database;
let dispose: () => Promise<void>;
afterAll(() => dispose());

const PASSWORD = "a long passphrase for the tests";
let passwordHash = "";
beforeAll(async () => {
  ({ db, dispose } = await createTestDatabase());
  passwordHash = await hashPassword(PASSWORD);
});

beforeEach(async () => {
  await resetDatabase(db);
});

const now = new Date("2026-12-03T12:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);

function attempt(password: string, address: string | undefined, at = now) {
  return signIn(db, { password, address, passwordHash, now: at });
}

async function signedInToken(): Promise<string> {
  const result = await attempt(PASSWORD, "203.0.113.1");
  if (!result.ok) throw new Error("setup failed");
  return result.value.token;
}

describe("signIn", () => {
  test("with the right password, stores a session under the token's digest only", async () => {
    const result = await attempt(PASSWORD, "203.0.113.1");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const stored = await findSession(db, hashSessionToken(result.value.token));
    expect(stored).toEqual({
      tokenHash: hashSessionToken(result.value.token),
      createdAt: now,
      expiresAt: later(SESSION_LIFETIME_MS),
    });
    expect(await findSession(db, result.value.token)).toBeUndefined();
  });

  test("with a wrong password, starts no session", async () => {
    const result = await attempt("not the passphrase at all", "203.0.113.1");

    expect(result).toEqual({ ok: false, error: { kind: "wrong_password" } });
  });

  test("refuses an address after too many failures, even with the right password", async () => {
    const { failures, windowMs } = SIGN_IN_LIMITS.perAddress;
    for (let index = 0; index < failures; index += 1) {
      await attempt("wrong", "203.0.113.1", later(index * 1000));
    }

    const blocked = await attempt(PASSWORD, "203.0.113.1", later(failures * 1000));
    const otherAddress = await attempt(PASSWORD, "198.51.100.7", later(failures * 1000));
    const afterWindow = await attempt(PASSWORD, "203.0.113.1", later(windowMs + 1000));

    expect(blocked).toEqual({ ok: false, error: { kind: "throttled", retryAt: later(windowMs) } });
    expect(otherAddress.ok).toBe(true);
    expect(afterWindow.ok).toBe(true);
  });

  test("refuses everyone once failures from all addresses reach the overall limit", async () => {
    const { failures } = SIGN_IN_LIMITS.overall;
    for (let index = 0; index < failures; index += 1) {
      // Each address stays under its own limit.
      await insertSignInAttempt(db, {
        address: `203.0.113.${index}`,
        succeeded: false,
        attemptedAt: later(index * 1000),
      });
    }

    const result = await attempt(PASSWORD, "198.51.100.7", later(failures * 1000));

    expect(result).toMatchObject({ ok: false, error: { kind: "throttled" } });
  });

  test("without a known address, is limited only by the overall count", async () => {
    for (let index = 0; index < SIGN_IN_LIMITS.perAddress.failures; index += 1) {
      await attempt("wrong", undefined, later(index * 1000));
    }

    const result = await attempt(PASSWORD, undefined, later(10_000));

    expect(result.ok).toBe(true);
  });
});

describe("authenticate", () => {
  test("finds the session for a valid token", async () => {
    const token = await signedInToken();

    expect(await authenticate(db, token, later(1000))).toMatchObject({ createdAt: now });
  });

  test("knows nothing of an unknown token", async () => {
    expect(await authenticate(db, "made-up-token", now)).toBeUndefined();
  });

  test("rejects and removes an expired session", async () => {
    const token = await signedInToken();

    expect(await authenticate(db, token, later(SESSION_LIFETIME_MS))).toBeUndefined();
    expect(await findSession(db, hashSessionToken(token))).toBeUndefined();
  });

  test("pushes the expiry forward once half the lifetime has passed", async () => {
    const token = await signedInToken();
    const visit = later(SESSION_LIFETIME_MS / 2 + 1000);

    const session = await authenticate(db, token, visit);

    expect(session?.expiresAt).toEqual(new Date(visit.getTime() + SESSION_LIFETIME_MS));
    expect((await findSession(db, hashSessionToken(token)))?.expiresAt).toEqual(session?.expiresAt);
  });
});

describe("signOut", () => {
  test("ends the session, so its token no longer authenticates", async () => {
    const token = await signedInToken();

    await signOut(db, token);
    await signOut(db, token);

    expect(await authenticate(db, token, now)).toBeUndefined();
  });
});
