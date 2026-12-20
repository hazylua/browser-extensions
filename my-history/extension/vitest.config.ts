import { defineConfig } from "vitest/config";

export default defineConfig({
  // Node has no IndexedDB; the stores under test get an in-memory one.
  test: {
    include: ["src/**/*.test.ts", "tools/**/*.test.ts"],
    setupFiles: ["fake-indexeddb/auto"],
  },
});
