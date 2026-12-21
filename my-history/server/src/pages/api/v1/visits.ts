import type { APIRoute } from "astro";

import { database } from "../../../app/database";
import { apiError, authErrorResponse, parseJson, readSignedRequest } from "../../../app/sync-api";
import { authenticate } from "../../../devices";
import { recordVisits, visitBatchSchema } from "../../../visits";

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
