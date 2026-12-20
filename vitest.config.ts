import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Levantar la base en memoria tarda unos segundos
    hookTimeout: 60000,
    testTimeout: 20000,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});
