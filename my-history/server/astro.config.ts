import cloudflare from "@astrojs/cloudflare";
import { defineConfig, envField } from "astro/config";

/**
 * Where the log is served. The hazylua.dev gateway forwards /logs/ to this Worker unchanged, so
 * the app owns /logs/browsing and answers 404 for the rest of /logs/. Someone hosting their own
 * copy sets BASE_PATH at build time, such as BASE_PATH=/ for a domain of its own.
 */
const base = process.env["BASE_PATH"] ?? "/logs/browsing";

export default defineConfig({
  site: process.env["SITE"] ?? "https://hazylua.dev",
  base,
  output: "server",
  adapter: cloudflare({
    configPath: "tools/cloudflare/wrangler.jsonc",
    imageService: "passthrough",
  }),
  // Sign-in sessions live in D1 (see src/auth); Astro's own sessions would need a KV namespace.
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
      // SELF's markup carries values in style attributes: a table's column count and each
      // icon's stroke width. Scripts get no such allowance.
      styleDirective: {
        resources: ["'self'", { resource: "'unsafe-inline'", kind: "attribute" }],
      },
    },
  },
  env: {
    schema: {
      // The scrypt hash of the owner's password, from `pnpm auth:hash-password`.
      AUTH_PASSWORD_HASH: envField.string({ context: "server", access: "secret" }),
    },
  },
});
