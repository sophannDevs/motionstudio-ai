import { defineConfig } from "vite";
import path from "node:path";
const here = import.meta.dirname;
// Node-side build (History uses constructor parameter properties, which Node's type stripping refuses).
export default defineConfig({
  build: { ssr: path.join(here, "src/core.ts"), outDir: path.join(here, "dist-core"), emptyOutDir: true, target: "node22",
    rollupOptions: { output: { entryFileNames: "core.mjs", format: "es" } } },
});
