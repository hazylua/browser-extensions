import type { APIRoute } from "astro";

import { database } from "../../app/database";
import { keyFromAuthorization } from "../../keys";
import { readBodyWithLimit } from "../../shared/http";
import { recordVisits, visitBatchSchema } from "../../visits";

/** 500 visits of 8 KiB URLs, with room for the JSON around them. */
const MAX_BODY_BYTES = 5 * 1024 * 1024;

/**
 * Takes a batch of visits from the extension, authorized by `Authorization: Bearer <key>`.
 * 200 with the count stored; 400 for a body that isn't a batch; 401 for a missing, unknown or
 * revoked key; 413 for a body over the limit. The client address is the one Cloudflare saw
 * (CF-Connecting-IP), which a client can't forge through the edge.
 */
export const POST: APIRoute = async ({ request }) => {
  const keyText = keyFromAuthorization(request.headers.get("Authorization"));
  if (keyText === undefined) {
    return Response.json({ error: "unknown_key" }, { status: 401 });
  }
  const body = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (body === undefined) {
    return Response.json({ error: "too_large" }, { status: 413 });
  }
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return Response.json({ error: "invalid_batch" }, { status: 400 });
  }
  const parsed = visitBatchSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "invalid_batch" }, { status: 400 });
  }
  const result = await recordVisits(database, {
    keyText,
    batch: parsed.data,
    ip: request.headers.get("CF-Connecting-IP"),
    now: new Date(),
  });
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 401 });
  }
  return Response.json(result.value);
};
