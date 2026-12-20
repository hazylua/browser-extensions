import type { APIRoute } from "astro";

import { database } from "../../../app/database";
import { apiError, authErrorResponse, parseJson, readSignedRequest } from "../../../app/sync-api";
import { registerDevice, registrationSchema, stateAnswer } from "../../../devices";

/**
 * Registers a browser's key (api/sync.md). 202 while its code waits for the owner, 200 once
 * added, 403 once revoked, 401 for a bad signature, 429 when too many keys wait already.
 */
export const POST: APIRoute = async ({ request }) => {
  const signed = await readSignedRequest(request);
  if (signed instanceof Response) {
    return signed;
  }
  const parsed = registrationSchema.safeParse(parseJson(signed.body));
  if (!parsed.success) {
    return apiError("invalid_registration", 400);
  }
  const result = await registerDevice(database, signed, parsed.data, new Date());
  if (!result.ok) {
    return result.error === "too_many_pending"
      ? apiError(result.error, 429)
      : authErrorResponse(result.error);
  }
  if (result.value === "pending") {
    return Response.json({ status: "pending" }, { status: 202 });
  }
  const answer = stateAnswer(result.value);
  return Response.json(answer.body, { status: answer.status });
};
