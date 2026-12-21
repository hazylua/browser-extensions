import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/*/tables.ts",
  out: "./drizzle",
  casing: "snake_case",
  strict: true,
});
