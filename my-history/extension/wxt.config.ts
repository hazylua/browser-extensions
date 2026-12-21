import { defineConfig } from "wxt";

import { markdown } from "./tools/markdown";

export default defineConfig({
  srcDir: "src",
  vite: () => ({ plugins: [markdown()] }),
  // Mozilla's reviewers rebuild the add-on from the sources zip, so it holds the whole workspace's build:
  // https://extensionworkshop.com/documentation/publish/source-code-submission/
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
      "webNavigation",
      "storage",
      "alarms",
      ...(browser === "firefox" ? [] : ["identity", "identity.email"]),
    ],
    optional_host_permissions: ["https://*/*", "http://*/*"],
    ...(process.env["MY_HISTORY_E2E"] === "1"
      ? { host_permissions: ["http://localhost/*", "http://127.0.0.1/*"] }
      : {}),
    options_ui: { open_in_tab: true },
    action: { default_title: "__MSG_actionTitle__" },
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "my-history@hazylua.dev",
              // The first releases with built-in data consent (desktop 140, Android 142):
              // https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
              strict_min_version: "140.0",
              update_url:
                "https://github.com/hazylua/browser-extensions/releases/latest/download/my-history-updates.json",
              data_collection_permissions: {
                required: ["none"],
                optional: ["browsingActivity", "personallyIdentifyingInfo"],
              },
            },
            gecko_android: { strict_min_version: "142.0" },
          },
        }
      : {}),
  }),
});
