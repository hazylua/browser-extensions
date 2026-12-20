import type { APIRoute } from "astro";

/** Discovery (api/sync.md): tells the extension this address is a version 1 backend. */
export const GET: APIRoute = () => Response.json({ api: "myhistory-sync", version: 1 });
