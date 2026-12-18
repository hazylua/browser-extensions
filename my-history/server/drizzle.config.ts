import { defineConfig } from "drizzle-kit";

// Only `generate` runs through Drizzle Kit. Wrangler applies the SQL it writes to D1
// (`migrations_dir` in tools/cloudflare/wrangler.jsonc), locally and in the deploy.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/*/tables.ts",
  out: "./drizzle",
  casing: "snake_case",
  strict: true,
});
