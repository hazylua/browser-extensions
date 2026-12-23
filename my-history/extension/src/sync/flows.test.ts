import { beforeEach, expect, test, vi } from "vitest";

import { fakeBrowser } from "../shared/fake-browser";

vi.mock("wxt/browser", () => ({ browser: fakeBrowser() }));

const { connect, resendFrom, syncNow } = await import("./flows");
const { addVisits, clearVisits, countVisits, deleteVisit, listVisits, restoreVisit } =
  await import("../visits");
const { readPairing } = await import("../device");
const { readStatus } = await import("./store");
const { browser } = await import("wxt/browser");

const SERVER = "https://backend.test/logs";
const device = { id: "d1", browser: "Firefox", browserVersion: "146.0", account: null };
const now = () => 1_766_000_000_000;

function fromBase64Url(text: string): Uint8Array {
  return Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
    c.charCodeAt(0),
  );
}

async function hash(body: string): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)),
  );
  return btoa(String.fromCharCode(...digest))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function fakeBackend() {
  const state = {
    publicKey: undefined as JsonWebKey | undefined,
    status: "pending" as "pending" | "approved" | "revoked",
    stored: [] as unknown[],
  };
  async function verified(request: Request, body: string): Promise<boolean> {
    if (state.publicKey === undefined) {
      return false;
    }
    const url = new URL(request.url);
    const input = [
      "myhistory-v1",
      request.method,
      `${url.pathname}${url.search}`,
      request.headers.get("MyHistory-Timestamp"),
      await hash(body),
    ].join("\n");
    const key = await crypto.subtle.importKey(
      "jwk",
      state.publicKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    return crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      fromBase64Url(request.headers.get("MyHistory-Signature") ?? "") as BufferSource,
      new TextEncoder().encode(input),
    );
  }
  const fetch = async (input: string, init: RequestInit = {}) => {
    const request = new Request(input, init);
    const body = await request.text();
    const path = new URL(request.url).pathname.replace("/logs", "");
    if (path === "/api/v1") {
      return Response.json({ api: "myhistory-sync", version: 1 });
    }
    if (path === "/api/v1/devices") {
      state.publicKey = (JSON.parse(body) as { publicKey: JsonWebKey }).publicKey;
    }
    if (!(await verified(request, body))) {
      return Response.json({ error: "bad_signature" }, { status: 401 });
    }
    if (state.status === "revoked") {
      return Response.json({ error: "revoked" }, { status: 403 });
    }
    if (path === "/api/v1/devices" || path === "/api/v1/devices/me") {
      return Response.json(
        { status: state.status },
        { status: state.status === "pending" && path === "/api/v1/devices" ? 202 : 200 },
      );
    }
    if (state.status === "pending") {
      return Response.json({ error: "pending" }, { status: 403 });
    }
    const batch = JSON.parse(body) as { visits: unknown[] };
    state.stored.push(...batch.visits);
    return Response.json({ stored: batch.visits.length });
  };
  return { state, fetch };
}

beforeEach(async () => {
  await clearVisits();
  (browser.storage.local as unknown as { clear(): void }).clear();
});

function visits(count: number) {
  return Array.from({ length: count }, (_, n) => ({
    url: `https://e.com/${n}`,
    visitedAt: n,
    timeZone: "UTC",
  }));
}

test("connects pending, syncs everything once approved, and stops when revoked", async () => {
  const backend = fakeBackend();
  vi.stubGlobal("fetch", backend.fetch);
  await addVisits(visits(250));

  const connected = await connect(SERVER, device, now);
  expect(connected).toMatchObject({ ok: true, value: { status: "pending" } });
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("pending");
  expect(backend.state.stored).toHaveLength(0);

  backend.state.status = "approved";
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("sent");
  expect(backend.state.stored).toHaveLength(250);
  expect((await readPairing())?.status).toBe("approved");

  await addVisits(visits(1));
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("sent");
  expect(backend.state.stored).toHaveLength(251);
  expect(await syncNow(device, { keepLocal: true }, now)).toBeUndefined();

  backend.state.status = "revoked";
  await addVisits(visits(1));
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("refused");
  expect((await readPairing())?.status).toBe("revoked");
  expect(await syncNow(device, { keepLocal: true }, now)).toBeUndefined();
});

test("moves the log to the backend when local copies aren't kept", async () => {
  const backend = fakeBackend();
  backend.state.status = "approved";
  vi.stubGlobal("fetch", backend.fetch);
  await addVisits(visits(3));
  await connect(SERVER, device, now);
  expect(await countVisits()).toBe(3);
  expect(await syncNow(device, { keepLocal: false }, now)).toBe("sent");
  expect(await countVisits()).toBe(0);
});

test("sends a visit that was restored after a sync had passed it", async () => {
  const backend = fakeBackend();
  backend.state.status = "approved";
  vi.stubGlobal("fetch", backend.fetch);
  await connect(SERVER, device, now);
  await addVisits(visits(3));
  const deleted = (await listVisits({ limit: 10 }))[1];
  if (deleted === undefined) {
    throw new Error("expected three visits");
  }
  await deleteVisit(deleted.id);
  await syncNow(device, { keepLocal: true }, now);
  expect(backend.state.stored).not.toContainEqual(expect.objectContaining({ url: deleted.url }));

  await restoreVisit(deleted);
  await resendFrom(deleted.id);
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("sent");
  expect(backend.state.stored).toContainEqual(expect.objectContaining({ url: deleted.url }));
});

test("refuses an address that isn't a backend", async () => {
  vi.stubGlobal("fetch", async () => new Response("<html>", { status: 200 }));
  expect(await connect(SERVER, device, now)).toEqual({ ok: false, error: "not_a_backend" });
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("offline");
  });
  expect(await connect(SERVER, device, now)).toEqual({ ok: false, error: "unreachable" });
});

test("keeps the status a failed sync got, and none when nothing answered", async () => {
  const backend = fakeBackend();
  backend.state.status = "approved";
  vi.stubGlobal("fetch", backend.fetch);
  await connect(SERVER, device, now);
  await addVisits(visits(1));

  vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("retry");
  expect((await readStatus()).lastHttpStatus).toBe(503);

  vi.stubGlobal("fetch", async () => {
    throw new TypeError("offline");
  });
  expect(await syncNow(device, { keepLocal: true }, now)).toBe("retry");
  expect((await readStatus()).lastHttpStatus).toBeUndefined();
});
