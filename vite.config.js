import { defineConfig } from "vite";
import { precacheWorker } from "./scripts/precache-plugin.js";

export default defineConfig({
  plugins: [precacheWorker()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
