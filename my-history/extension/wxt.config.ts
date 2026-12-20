import { defineConfig } from "wxt";

/**
 * One codebase, two builds: `wxt build` writes Chrome's MV3 package and `wxt build -b firefox`
 * Firefox's. WXT turns the background entry into a service worker for Chrome and an event page
 * for Firefox, and drops the keys a browser doesn't know.
 */
export default defineConfig({
  srcDir: "src",
  // Mozilla's reviewers rebuild the minified add-on from the sources zip, so it holds the
  // workspace's lockfile and build steps (SOURCES.md) too, not only this package.
  zip: {
    sourcesRoot: "..",
    includeSources: [
      "SOURCES.md",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      "extension/**",
    ],
    excludeSources: ["server/**", "extension/.output/**", "extension/.wxt/**"],
  },
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: "__MSG_extensionName__",
    description: "__MSG_extensionDescription__",
    default_locale: "en",
    permissions: [
      // Page loads and single-page navigations in the top frame.
      "webNavigation",
      // Settings and the queue of visits waiting to be sent.
      "storage",
      // Retries sending while the server can't be reached.
      "alarms",
      // Chrome only: the email of the profile's signed-in Google account.
      ...(browser === "firefox" ? [] : ["identity", "identity.email"]),
    ],
    // The server's address is a setting, so the extension asks for that one origin when it is
    // saved instead of asking for every site at install.
    optional_host_permissions: ["https://*/*", "http://*/*"],
    // Browser tests can't press the permission prompt, so their build holds localhost already.
    ...(process.env["MY_HISTORY_E2E"] === "1"
      ? { host_permissions: ["http://localhost/*", "http://127.0.0.1/*"] }
      : {}),
    options_ui: { open_in_tab: true },
    // Firefox only; Chrome warns about keys it doesn't know.
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "my-history@hazylua.dev",
              // 140 is the first desktop release with the built-in data consent declared below.
              strict_min_version: "140.0",
              update_url:
                "https://github.com/hazylua/browser-extensions/releases/latest/download/my-history-updates.json",
              data_collection_permissions: {
                // Every visited address goes to the server; the account label can name a person.
                required: ["browsingActivity", "personallyIdentifyingInfo"],
              },
            },
            // Android's first release with that consent.
            gecko_android: { strict_min_version: "142.0" },
          },
        }
      : {}),
  }),
});
