const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function appUrl(path: string): string {
  return `${BASE}${path}`;
}

export function appPathOf(urlPath: string): string | undefined {
  if (urlPath === BASE) {
    return "/";
  }
  return urlPath.startsWith(`${BASE}/`) ? urlPath.slice(BASE.length) : undefined;
}

export function isAboveApp(urlPath: string): boolean {
  if (BASE === "" || urlPath === BASE) {
    return false;
  }
  const folder = urlPath.endsWith("/") ? urlPath : `${urlPath}/`;
  return `${BASE}/`.startsWith(folder);
}
