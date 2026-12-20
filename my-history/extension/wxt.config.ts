import { defineConfig } from "wxt";

import { markdown } from "./tools/markdown";

/**
 * One codebase, two builds: `wxt build` writes Chrome's MV3 package and `wxt build -b firefox`
 * Firefox's. WXT turns the background entry into a service worker for Chrome and an event page
 * for Firefox, and drops the keys a browser doesn't know.
 */
export default defineConfig({
  srcDir: "src",
  // The backend guide page renders ../api/*.md, parsed at build time.
  vite: () => ({ plugins: [markdown()] }),
  // Mozilla's reviewers rebuild the minified add-on from the sources zip, so it holds the
  // workspace's lockfile and build steps (SOURCES.md) too, not only this package.
  zip: {
    sourcesRoot: "..",
    includeSources: [
      "SOURCES.md",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      "DESIGN_SYSTEM_VERSION",
      "vendor/**",
      "api/**",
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
      // Settings, the pairing with a backend, and settings shared through the browser account.
      "storage",
      // Syncs every minute and trims the log every hour.
      "alarms",
      // Chrome only: the email of the profile's signed-in Google account.
      ...(browser === "firefox" ? [] : ["identity", "identity.email"]),
    ],
    // A backend's address is typed in the options, so the extension asks for that one origin
    // when connecting instead of asking for every site at install.
    optional_host_permissions: ["https://*/*", "http://*/*"],
    // Browser tests can't press the permission prompt, so their build holds localhost already.
    ...(process.env["MY_HISTORY_E2E"] === "1"
      ? { host_permissions: ["http://localhost/*", "http://127.0.0.1/*"] }
      : {}),
    options_ui: { open_in_tab: true },
    // The toolbar button opens the log.
    action: { default_title: "__MSG_actionTitle__" },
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
                // The log stays on the computer unless the person connects a backend, which is
                // when visited addresses and the account label (it can name a person) leave it.
                required: ["none"],
                optional: ["browsingActivity", "personallyIdentifyingInfo"],
              },
            },
            // Android's first release with that consent.
            gecko_android: { strict_min_version: "142.0" },
          },
        }
      : {}),
  }),
});
