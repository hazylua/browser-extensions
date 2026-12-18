// Enforces the bucket rules: buckets import each other only through index.ts, shared/ knows no
// domain, and types and rules stay free of browser APIs. entrypoints/ wires buckets together,
// like app/ in a web project.

const ENTRY_POINTS = "^src/entrypoints/";
const DOMAIN_FILES = "^src/[^/]+/(types|rules)(\\.ts$|/)";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "import-buckets-through-index",
      severity: "error",
      comment: "Buckets import each other only through index.ts. shared/ is imported directly.",
      from: { path: "^src/([^/]+)/", pathNot: ENTRY_POINTS },
      to: {
        path: "^src/[^/]+/",
        pathNot: ["^src/$1/", "^src/[^/]+/index\\.ts$", "^src/shared/"],
      },
    },
    {
      name: "entry-points-use-index",
      severity: "error",
      from: { path: ENTRY_POINTS },
      to: {
        path: "^src/[^/]+/",
        pathNot: ["^src/entrypoints/", "^src/[^/]+/index\\.ts$", "^src/shared/"],
      },
    },
    {
      name: "shared-has-no-domain-knowledge",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/", pathNot: "^src/shared/" },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment: "types and rules never touch browser APIs.",
      from: { path: DOMAIN_FILES, pathNot: "\\.test\\.ts$" },
      to: { path: ["node_modules/(wxt|@wxt-dev)/", "^src/[^/]+/(store|flows|detect)\\.ts$"] },
    },
    {
      name: "not-to-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      mainFields: ["module", "main", "types", "typings"],
    },
  },
};
