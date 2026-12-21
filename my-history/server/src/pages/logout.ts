import type { APIRoute } from "astro";

import { database } from "../app/database";
import { clearSessionCookie, SESSION_COOKIE } from "../app/session";
import { signOut } from "../auth";
import { appUrl } from "../shared/app-url";

export const POST: APIRoute = async ({ cookies, redirect }) => {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token !== undefined) {
    await signOut(database, token);
  }
  clearSessionCookie(cookies);
  return redirect(appUrl("/login"), 303);
};
