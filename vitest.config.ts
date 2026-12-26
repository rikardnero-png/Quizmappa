import { defineConfig } from "vitest/config";

export default defineConfig({
  define: { __BUILD__: JSON.stringify("test") },
  test: { include: ["src/test/**/*.test.ts"] },
});
