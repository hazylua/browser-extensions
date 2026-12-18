import type { APIRoute } from "astro";

import { database } from "../app/database";
import { clearSessionCookie, SESSION_COOKIE } from "../app/session";
import { signOut } from "../auth";
import { appUrl } from "../shared/app-url";

/**
 * Ends the browser's session and clears its cookie. POST only, so a link or an image can't sign
 * the user out; Astro's origin check refuses the form from another site.
 */
export const POST: APIRoute = async ({ cookies, redirect }) => {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token !== undefined) {
    await signOut(database, token);
  }
  clearSessionCookie(cookies);
  return redirect(appUrl("/login"), 303);
};
