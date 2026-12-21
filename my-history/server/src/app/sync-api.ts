import type { AuthError, SignedRequest } from "../devices";
import { readBodyWithLimit } from "../shared/http";

export const MAX_BODY_BYTES = 5 * 1024 * 1024;

export function apiError(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

export function authErrorResponse(error: AuthError): Response {
  return apiError(error, 401);
}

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

export function parseJson(body: string): unknown {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return undefined;
  }
}
