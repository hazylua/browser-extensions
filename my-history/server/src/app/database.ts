import { env } from "cloudflare:workers";

import { createDatabase } from "../shared/database";

export const database = createDatabase(env.DB);
