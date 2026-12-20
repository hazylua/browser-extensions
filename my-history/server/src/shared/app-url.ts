/** Where the app is mounted, such as "/finances", or "" at the root. */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/**
 * The URL path for a path inside the app, such as "/transactions", under the base the app is
 * served at (`base` in astro.config.ts). Code passes app paths around and converts them only
 * where a URL leaves for the browser: links, form actions and redirects.
 */
export function appUrl(path: string): string {
  return `${BASE}${path}`;
}

/** The app path of a URL path: the inverse of appUrl. Undefined for a path outside the app. */
export function appPathOf(urlPath: string): string | undefined {
  if (urlPath === BASE) {
    return "/";
  }
  return urlPath.startsWith(`${BASE}/`) ? urlPath.slice(BASE.length) : undefined;
}

/**
 * True for a URL path that leads into the app's base without reaching it, such as "/logs/" for an
 * app at "/logs/browsing": a person trimming the address lands there. False at the root.
 */
export function isAboveApp(urlPath: string): boolean {
  if (BASE === "" || urlPath === BASE) {
    return false;
  }
  const folder = urlPath.endsWith("/") ? urlPath : `${urlPath}/`;
  return `${BASE}/`.startsWith(folder);
}
