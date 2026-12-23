import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [react(), cloudflare()],
  // Samma märke i servern och i mobilernas kod, så att en mobil märker när den är gammal.
  define: { __BUILD__: JSON.stringify(process.env.GITHUB_SHA ?? String(Date.now())) },
  server: { host: true },
});
