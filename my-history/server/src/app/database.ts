import { env } from "cloudflare:workers";

import { createDatabase } from "../shared/database";

/** The D1 database bound as DB in tools/cloudflare/wrangler.jsonc. One client serves every request. */
export const database = createDatabase(env.DB);
