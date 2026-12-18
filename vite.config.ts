import basicSsl from "@vitejs/plugin-basic-ssl";
import { defineConfig } from "vitest/config";
import { swRevisions } from "./tools/build/swRevisions.mjs";

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "lan" ? [basicSsl({ name: "nanosatthu-lan" }), swRevisions()] : [swRevisions()],
  build: {
    target: "es2022",
    sourcemap: mode === "maps",
    chunkSizeWarningLimit: 4096,
  },
  server: {
    port: 5173,
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
}));
