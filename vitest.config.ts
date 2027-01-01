import { defineConfig } from "vitest/config";

export default defineConfig({
  // A test starts pages in Chromium, and the first one waits until the lesson is built.
  // Each test has a browser context of its own, so they can run at the same time.
  test: {
    include: ["test/**/*.test.ts"],
    testTimeout: 20_000,
    hookTimeout: 60_000,
    sequence: { concurrent: true },
  },
});
