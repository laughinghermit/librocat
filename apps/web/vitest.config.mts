import { defineConfig } from "vitest/config";

// The one timeout for every test, so no test sets its own. The e2e suites
// (tests/*.e2e.test.ts) call a running stack beside other suites, and
// GitHub's runners are 3 to 4 times slower than a laptop: CI gets 3 minutes.
export default defineConfig({
  test: { testTimeout: process.env.CI ? 180_000 : 60_000 },
});
