import { defineMiddleware, sequence } from "astro:middleware";

import { database } from "./app/database";
import { clearSessionCookie, SESSION_COOKIE, setSessionCookie } from "./app/session";
import { authenticate } from "./auth";
import { appPathOf, appUrl, isAboveApp } from "./shared/app-url";

const PUBLIC_PATHS = new Set(["/login", "/logout"]);
const SYNC_API = "/api/v1";

function isPublic(path: string): boolean {
  return PUBLIC_PATHS.has(path) || path === SYNC_API || path.startsWith(`${SYNC_API}/`);
}

function appPath(url: URL): string | undefined {
  const path = appPathOf(url.pathname);
  return path !== undefined && path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

const requireSession = defineMiddleware(async (context, next) => {
  const path = appPath(context.url);
  if (path === undefined && isAboveApp(context.url.pathname)) {
    return context.redirect(appUrl("/"), 302);
  }
  if (path === undefined || isPublic(path)) {
    return next();
  }
  const token = context.cookies.get(SESSION_COOKIE)?.value;
  const session = token === undefined ? undefined : await authenticate(database, token, new Date());
  if (token !== undefined && session !== undefined) {
    setSessionCookie(context.cookies, token, session.expiresAt);
    return next();
  }
  if (token !== undefined) {
    clearSessionCookie(context.cookies);
  }
  if (context.request.method === "GET" || context.request.method === "HEAD") {
    const returnTo = `${path}${context.url.search}`;
    const query = returnTo === "/" ? "" : `?${new URLSearchParams({ next: returnTo }).toString()}`;
    return context.redirect(appUrl(`/login${query}`), 303);
  }
  return new Response(null, { status: 401 });
});

const securityHeaders = defineMiddleware(async (context, next) => {
  const response = await next();
  const headers = response.headers;
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Strict-Transport-Security", "max-age=63072000");
  if (appPath(context.url) !== "/login") {
    headers.set("Cache-Control", "no-store");
  }
  return response;
});

export const onRequest = sequence(securityHeaders, requireSession);
