# myHistory

A browser extension that sends every page you visit to a server you run, and the server that keeps them: a log behind a sign-in, with a page that issues one key per browser.

One codebase builds both the Firefox and the Chrome extension ([WXT](https://wxt.dev)). The server is an Astro app on Cloudflare Workers with D1. The one at `hazylua.dev/logs/browsing` is the owner's; anyone can run their own and point the extension at it.

| Folder | What it is |
| --- | --- |
| [extension/](extension/) | The extension, for Firefox 140+ and Chromium browsers |
| [server/](server/) | The log, the sign-in and the key page, plus the API the extension posts to |

## What gets logged

Each visit is one entry with:

- **URL**, for every page shown in a tab's top frame over http or https. Reloads count. Single-page apps count when they change the address (`pushState`); a `replaceState` that keeps the address doesn't. Iframes, browser pages, files and private windows are left out (an extension doesn't run in private windows unless you allow it).
- **Time**, as Unix milliseconds from the browser's clock, plus the device's IANA time zone, so the log shows each visit in the local time where it happened.
- **Browser** name and version, from the browser's own APIs (`runtime.getBrowserInfo` in Firefox, `navigator.userAgentData` in Chromium).
- **Account**. Chrome reads the email of the Google account signed in to the profile (`identity.getProfileUserInfo`). Firefox gives extensions no access to the Firefox account, so there you type a label in the options; a label set in Chrome wins over the email too.
- **Device ID**, a random UUID the extension makes once per profile. It isn't derived from the machine, so reinstalling makes a new one.
- **IP**, recorded by the server from Cloudflare's `CF-Connecting-IP` header, never sent by the extension.

The extension queues visits in its storage and sends them in batches of up to 200 a couple of seconds after the last one. While the server can't be reached it retries every minute, keeping up to 20,000 visits and dropping the oldest past that.

## Keys

Behind the sign-in, the Keys page issues a key per browser. The key is shown once; the server stores only its SHA-256, so it can't be read back, only revoked. A revoked key's visits stay in the log and new ones are refused (401), which the extension's options page shows.

## Install the extension

- **Firefox:** each release on this repository's Releases page has a signed `.xpi` (an unlisted add-on, signed by Mozilla but not listed on addons.mozilla.org). Open it in Firefox to install. Firefox checks the release's `my-history-updates.json` for updates.
- **Chrome, Edge, Brave:** download the release's `-chrome.zip`, unzip it, open `chrome://extensions`, turn on Developer mode and choose Load unpacked.

Then open the extension's options, enter the server address (`https://hazylua.dev/logs/browsing` by default), paste the key and save. The browser asks once for permission to reach that server.

## Run your own server

You need a Cloudflare account. In `server/`:

1. `pnpm install` (from this folder, the workspace root).
2. `pnpm exec wrangler d1 create <name>` and put the database's name and id in `tools/cloudflare/wrangler.jsonc`. Change the Worker's `name` there too.
3. `pnpm auth:hash-password`, then `pnpm exec wrangler secret put AUTH_PASSWORD_HASH -c tools/cloudflare/wrangler.jsonc` with the hash it printed. The password is never stored, only its scrypt hash.
4. `pnpm exec wrangler d1 migrations apply DB --remote -c tools/cloudflare/wrangler.jsonc`.
5. `BASE_PATH=/ SITE=https://your.domain pnpm build`, then `pnpm exec wrangler deploy -c dist/server/wrangler.json`. `BASE_PATH` is where the app lives on the domain (`/logs/browsing` by default). Add a route or custom domain to the Worker, since this repository's config has none: on hazylua.dev a gateway Worker forwards `/logs/` to it.

## Develop

```sh
pnpm install
pnpm verify                     # both packages: types, lint, boundaries, format, tests

cd extension
pnpm dev                        # Chrome with the extension loaded and reloading
pnpm dev:firefox

cd server
echo "AUTH_PASSWORD_HASH=$(pnpm -s auth:hash-password)" > tools/cloudflare/.dev.vars
pnpm db:migrate:local
pnpm dev                        # http://localhost:4321/logs/browsing/
```

The server's integration tests run against Wrangler's local D1 in a temporary folder, so they need no account. `pnpm db:generate` writes a migration after a change to a `tables.ts`.

Building the extension with `MY_HISTORY_E2E=1` adds host permissions for localhost, so a browser test can save the options without pressing the permission prompt. Never ship that build.

## Releases

Bump `extension/package.json`'s version, then publish a release on the repository's Releases page with a new tag `my-history-v<version>` matching it. The release workflow builds both zips, has Mozilla sign the Firefox one (repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`) and attaches the signed `.xpi`, the Chrome zip and `my-history-updates.json` to that release, a few minutes later. To attach them again, run the workflow from the Actions tab with the tag. Mozilla signs each version once.

## License

The code is [MIT](../LICENSE). `server/vendor/self-web/` is a copy of SELF Web, the design system's stylesheets, and keeps its own licenses (PolyForm Noncommercial 1.0.0 for code, CC BY-NC 4.0 for content, in that folder); its fonts keep theirs.
