import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// One app, four source folders (DEC-037, ARCHITECTURE §15). Output goes to out/.
export default defineConfig({
  main: {
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } },
  },
  preload: {
    // A sandboxed preload must be one self-contained CommonJS file (no require of other modules).
    build: {
      externalizeDeps: false,
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/preload/index.ts') },
        output: { format: 'cjs', entryFileNames: '[name].js' },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    // The editor page, and the hidden export window's page (DEV-049, EXPORT_ENGINE §3).
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/renderer/index.html'), export: resolve(__dirname, 'src/renderer/export.html') } } },
    plugins: [react(), tailwindcss()],
  },
});
