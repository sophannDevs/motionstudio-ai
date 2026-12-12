import { defineConfig } from "vite";
import path from "node:path";
const here = import.meta.dirname;
// Renderer bundle (preview and export windows run the same code).
export default defineConfig({ root: path.join(here, "renderer"), base: "./", build: { outDir: path.join(here, "dist"), emptyOutDir: true, target: "es2023", assetsInlineLimit: 0 } });
