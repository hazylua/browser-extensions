/**
 * Reads a request body as UTF-8 text, giving up once it passes `maxBytes`, so a public
 * endpoint can't be made to buffer an arbitrarily large body. Returns undefined when too large.
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<string | undefined> {
  if (Number(request.headers.get("Content-Length") ?? 0) > maxBytes) {
    return undefined;
  }
  if (request.body === null) {
    return "";
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > maxBytes) {
      return undefined;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
