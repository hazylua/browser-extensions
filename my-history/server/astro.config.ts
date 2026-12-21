import cloudflare from "@astrojs/cloudflare";
import { defineConfig, envField } from "astro/config";

const base = process.env["BASE_PATH"] ?? "/logs/browsing";

export default defineConfig({
  site: process.env["SITE"] ?? "https://hazylua.dev",
  base,
  output: "server",
  adapter: cloudflare({
    configPath: "tools/cloudflare/wrangler.jsonc",
    imageService: "passthrough",
  }),
  session: false,
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ],
      styleDirective: {
        resources: ["'self'", { resource: "'unsafe-inline'", kind: "attribute" }],
      },
    },
  },
  env: {
    schema: {
      AUTH_PASSWORD_HASH: envField.string({ context: "server", access: "secret" }),
    },
  },
});
