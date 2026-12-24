# myHistory

A browser extension that keeps its own log of every page you visit, apart from the browser's history, and can sync it to a backend you choose. Also here: the myHistory server, one such backend, with the log behind a sign-in.

One codebase builds both the Firefox and the Chrome extension ([WXT](https://wxt.dev)). The server is an Astro app on Cloudflare Workers with D1. The one at `hazylua.dev/logs/browsing` is the owner's; anyone can run their own, or write a backend of their own against the [sync API](api/sync.md).

| Folder | What it is |
| --- | --- |
| [extension/](extension/) | The extension, for Firefox 140+ and Chromium browsers |
| [api/](api/) | The sync API: what a backend implements so the extension can sync to it |
| [server/](server/) | The myHistory server: the log, the sign-in and the Devices page, plus the sync API |

## What gets logged

Each visit is one entry with:

- **URL**, for every page shown in a tab's top frame over http or https. Reloads count. Single-page apps count when they change the address (`pushState`); a `replaceState` that keeps the address doesn't. Iframes, browser pages, files and private windows are left out (an extension doesn't run in private windows unless you allow it).
- **Time**, as Unix milliseconds from the browser's clock, plus the device's IANA time zone, so the log shows each visit in the local time where it happened.
- **Browser** name and version, from the browser's own APIs (`runtime.getBrowserInfo` in Firefox, `navigator.userAgentData` in Chromium).
- **Account**. Chrome reads the email of the Google account signed in to the profile (`identity.getProfileUserInfo`). Firefox gives extensions no access to the Firefox account, so there you type a label in the options; a label set in Chrome wins over the email too.
- **Device ID**, a random UUID the extension makes once per profile. It isn't derived from the machine, so reinstalling makes a new one.
- **IP**, recorded by the myHistory server from Cloudflare's `CF-Connecting-IP` header, never sent by the extension.

URL and time zone are all the extension stores locally. Browser, account and device ID go along with each batch when it syncs.

## The log on your computer

Visits go into the extension's own IndexedDB database, not the browser's history: clearing the browser's history leaves them, and removing the extension removes them. The toolbar button opens the log, where you can search it, delete visits, delete everything and export it as JSON.

Two limits in the settings keep it from growing without end: how many days to keep visits (365 by default, 0 for no age limit) and how many visits to keep (100,000 by default, about 20 MB). Once an hour the extension deletes the oldest visits past either limit, whether or not a backend has them yet. Chrome and Firefox let an extension store far more than that (a share of the free disk), so the limits are about your disk, not a browser quota.

**Use these settings in your other browsers on the same account** puts the limits, the account name and the local copy choice in the browser account's sync storage (Firefox Sync or Chrome sync). The log itself never goes there: that storage holds about 100 KB.

## Sync to a backend

A backend is any server that implements the [sync API](api/sync.md); [api/backend-guide.md](api/backend-guide.md) is a short guide to building one, also shown in the extension. In the extension's settings, enter its https address and press Connect:

1. The extension checks the address answers the sync API (`GET /api/v1`).
2. It makes a key pair for this browser, with a private key the browser can't export. Then it registers the public key with the backend and shows a pairing code, such as `7F3K-Q2MD-9XAB`.
3. You add that code on the backend. On the myHistory server, that's the Devices page.
4. From then on the extension sends what the backend doesn't have yet, signed with that key. It sends a batch of up to 200 visits a couple of seconds after a visit, and retries every minute while the backend can't be reached. Everything logged before connecting goes too.

The extension trusts the backend for being the https address you typed. The backend trusts a browser once you add its code; it doesn't try to tell a Mozilla-signed build from a copy, which no server can. Removing a browser on the backend refuses its new visits and keeps the old ones. Disconnecting in the extension drops its key, so connecting again shows a new code.

Turn off **Keep synced visits in this browser** to move the log to the backend: each visit is deleted locally once the backend has it.

In Firefox, the add-on asks for no data collection at install. Connecting a backend asks for consent to send browsing activity and the account label, with Firefox's built-in data consent prompt.

## Install the extension

- **Firefox:** each release on this repository's Releases page has a signed `.xpi` (an unlisted add-on, signed by Mozilla but not listed on addons.mozilla.org). Open it in Firefox to install. Firefox checks the release's `my-history-updates.json` for updates.
- **Chrome, Edge, Brave:** download the release's `-chrome.zip`, unzip it, open `chrome://extensions`, turn on Developer mode and choose Load unpacked.

It logs to your computer from the start. To sync, open its settings, enter a backend's address and press Connect. The browser asks once for permission to reach that address. Then add the code it shows on the backend.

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

Building the extension with `MY_HISTORY_E2E=1` adds host permissions for localhost, so a browser test can connect without pressing the permission prompt. Never ship that build.

## Releases

Bump `extension/package.json`'s version, then publish a release on the repository's Releases page with a new tag `my-history-v<version>` matching it. The release workflow builds both zips, has Mozilla sign the Firefox one (repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`) and attaches the signed `.xpi`, the Chrome zip and `my-history-updates.json` to that release, a few minutes later. To attach them again, run the workflow from the Actions tab with the tag. Mozilla signs each version once.

## License

The code is [MIT](../LICENSE). `vendor/self-web/` is a copy of SELF Web, the design system's stylesheets, fonts and wordmark, and keeps its own licenses (PolyForm Noncommercial 1.0.0 for code, CC BY-NC 4.0 for content, in that folder); its fonts and the wordmark's letters keep theirs. The server and the extension's pages both use it; `scripts/update-self-web.sh <designs checkout>` refreshes it.
