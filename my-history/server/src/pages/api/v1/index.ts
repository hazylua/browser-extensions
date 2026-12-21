import type { APIRoute } from "astro";

export const GET: APIRoute = () => Response.json({ api: "myhistory-sync", version: 1 });
