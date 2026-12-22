import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "tests/e2e",
    timeout: 40_000,
    fullyParallel: true,
    workers: 4,
});
