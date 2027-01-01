import { defineConfig } from "vitest/config";

export default defineConfig({
  // A test starts pages in Chromium, and the first one waits until the lesson is built.
  // Each test has a browser context of its own, so they can run at the same time.
  test: {
    include: ["test/**/*.test.ts"],
    // It includes the wait for other builds, which take 17 seconds each on a machine with few cores.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    sequence: { concurrent: true },
  },
});
