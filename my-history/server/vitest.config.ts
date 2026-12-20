import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Integration tests share one local D1 database and empty it between tests.
    fileParallelism: false,
  },
});
