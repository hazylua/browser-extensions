import type { APIRoute } from "astro";

import { database } from "../../../app/database";
import { apiError, authErrorResponse, parseJson, readSignedRequest } from "../../../app/sync-api";
import { authenticate } from "../../../devices";
import { recordVisits, visitBatchSchema } from "../../../visits";

/**
 * Takes a batch of visits signed by an approved browser (api/sync.md). 200 with the count of new
 * visits; 400 for a body that isn't a batch; 401 for a bad signature or unknown key; 403 while
 * pending or once revoked; 413 past the size limit. The client address is the one Cloudflare saw
 * (CF-Connecting-IP), which a client can't forge through the edge.
 */
export const POST: APIRoute = async ({ request }) => {
  const signed = await readSignedRequest(request);
  if (signed instanceof Response) {
    return signed;
  }
  const now = new Date();
  const device = await authenticate(database, signed, now);
  if (!device.ok) {
    return authErrorResponse(device.error);
  }
  if (device.value.status !== "approved") {
    return apiError(device.value.status, 403);
  }
  const parsed = visitBatchSchema.safeParse(parseJson(signed.body));
  if (!parsed.success) {
    return apiError("invalid_batch", 400);
  }
  const result = await recordVisits(database, {
    device: device.value,
    batch: parsed.data,
    ip: request.headers.get("CF-Connecting-IP"),
    now,
  });
  return Response.json(result);
};
