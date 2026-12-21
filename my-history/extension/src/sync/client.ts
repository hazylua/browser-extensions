import { signRequest } from "../device";

export type Answer = { kind: "answered"; status: number; body: unknown } | { kind: "unreachable" };

export async function signedCall(
  keys: CryptoKeyPair,
  request: { method: "GET" | "POST"; url: string; payload?: unknown },
  now: () => number,
): Promise<Answer> {
  const body = request.payload === undefined ? "" : JSON.stringify(request.payload);
  try {
    const signed = await signRequest(keys, {
      method: request.method,
      url: request.url,
      body,
      timestamp: now(),
    });
    const response = await fetch(request.url, {
      method: request.method,
      headers: {
        ...signed,
        ...(request.payload === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(request.payload === undefined ? {} : { body }),
      credentials: "omit",
      cache: "no-store",
    });
    const parsed: unknown = await response.json().catch(() => undefined);
    return { kind: "answered", status: response.status, body: parsed };
  } catch {
    return { kind: "unreachable" };
  }
}

export async function fetchDiscovery(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, { credentials: "omit", cache: "no-store" });
    return response.ok ? await response.json().catch(() => null) : null;
  } catch {
    return undefined;
  }
}
