import type { APIRoute } from "astro";

import { database } from "../../../../app/database";
import { authErrorResponse, readSignedRequest } from "../../../../app/sync-api";
import { authenticate, stateAnswer } from "../../../../devices";

/** The signing browser's state (api/sync.md): pending, approved, or 403 once revoked. */
export const GET: APIRoute = async ({ request }) => {
  const signed = await readSignedRequest(request);
  if (signed instanceof Response) {
    return signed;
  }
  const device = await authenticate(database, signed, new Date());
  if (!device.ok) {
    return authErrorResponse(device.error);
  }
  const answer = stateAnswer(device.value.status);
  return Response.json(answer.body, { status: answer.status });
};
