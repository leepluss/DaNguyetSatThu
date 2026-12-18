import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tools/balance/**/*.sim.ts"],
    environment: "node",
    testTimeout: 3_600_000,
  },
});
