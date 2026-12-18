// Enforces the bucket rules from ARCHITECTURE.md.
// A bucket is any folder directly under src/ except the Astro entry points
// (pages/, actions/, middleware.ts) and app/, which wires buckets together.

const ENTRY_POINTS = "^src/(app|pages|actions)/|^src/middleware\\.ts$";
const DOMAIN_FILES = "^src/[^/]+/(types|rules)(\\.ts$|/)";
const SERVER_ONLY = "^src/[^/]+/(store|flows|tables|actions|secrets)(\\.ts$|/)";
const FRAMEWORK_PACKAGES = "node_modules/(astro|@astrojs|drizzle-orm|i18next)/";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "No cycles between modules. If two buckets need each other, the shared part is its own bucket.",
      from: {},
      to: { circular: true },
    },
    {
      name: "import-buckets-through-index",
      severity: "error",
      comment:
        "Buckets import each other only through index.ts. shared/ is a set of standalone modules, imported directly.",
      from: { path: "^src/([^/]+)/" },
      to: {
        path: "^src/[^/]+/",
        pathNot: ["^src/$1/", "^src/[^/]+/index\\.ts$", "^src/app/", "^src/shared/"],
      },
    },
    {
      name: "only-entry-points-import-app",
      severity: "error",
      comment: "app/ knows every bucket, so only Astro entry points may import it.",
      from: { path: "^src/", pathNot: ENTRY_POINTS },
      to: { path: "^src/app/" },
    },
    {
      name: "shared-has-no-domain-knowledge",
      severity: "error",
      comment: "shared/ never imports a domain bucket.",
      from: { path: "^src/shared/" },
      to: { path: "^src/", pathNot: "^src/shared/" },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment: "types and rules never import a framework, the database or server-only code.",
      from: { path: DOMAIN_FILES, pathNot: "\\.test\\.ts$" },
      to: { path: [FRAMEWORK_PACKAGES, SERVER_ONLY] },
    },
    {
      name: "components-stay-client-safe",
      severity: "error",
      comment:
        "React components get data through props or TanStack Query, never from store or flows.",
      from: { path: "\\.tsx$" },
      to: { path: [SERVER_ONLY, "node_modules/(pg|drizzle-orm)/"] },
    },
    {
      name: "not-to-unresolvable",
      severity: "error",
      comment:
        "Every import must resolve. Astro virtual modules (astro:*) are resolved by Astro at build time.",
      from: {},
      to: { couldNotResolve: true, pathNot: "^(astro|cloudflare):" },
    },
    {
      name: "not-to-dev-dep",
      severity: "error",
      comment: "Runtime code must not depend on devDependencies.",
      // test-database.ts is test support, used only by integration tests.
      from: { path: "^src/", pathNot: "\\.test\\.tsx?$|^src/shared/test-database\\.ts$" },
      to: { dependencyTypes: ["npm-dev"], dependencyTypesNot: ["type-only"] },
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
