import type { AuthError, SignedRequest } from "../devices";
import { readBodyWithLimit } from "../shared/http";

/** 500 visits of 8 KiB URLs, with room for the JSON around them. */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;

export function apiError(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

/** What each signature failure answers, by api/sync.md. */
export function authErrorResponse(error: AuthError): Response {
  return apiError(error, 401);
}

/**
 * A sync API request as the signature check needs it, or a 413 when the body passes the limit.
 * The signed path is the one in the request URL, which on Cloudflare is the one the client sent.
 */
export async function readSignedRequest(request: Request): Promise<SignedRequest | Response> {
  const body = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (body === undefined) {
    return apiError("too_large", 413);
  }
  const url = new URL(request.url);
  return {
    method: request.method,
    path: `${url.pathname}${url.search}`,
    body,
    keyId: request.headers.get("MyHistory-Key"),
    timestamp: request.headers.get("MyHistory-Timestamp"),
    signature: request.headers.get("MyHistory-Signature"),
  };
}

/** The body as JSON, or undefined when it isn't JSON. */
export function parseJson(body: string): unknown {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return undefined;
  }
}
