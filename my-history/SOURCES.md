# Building myHistory's Firefox add-on from these sources

This archive holds the add-on's source and the workspace files its build needs. The submitted add-on is built from it, unchanged, with:

1. Node.js 22.23.4 or later and pnpm 10.28.0 (`corepack enable` picks the version `package.json` names).
2. `pnpm install --frozen-lockfile --filter my-history-extension...` at the archive's root. The lockfile pins every dependency.
3. `cd extension && pnpm build:firefox`.

The add-on is then in `extension/.output/firefox-mv3/`. The build bundles and minifies with WXT (Vite); there is no remote code and no `eval`. The workspace's other package, the log server, is not part of the add-on and is left out of this archive.
