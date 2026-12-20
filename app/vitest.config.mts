import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', environment: 'node', include: ['test/unit/**/*.test.ts'] } },
      {
        plugins: [react()],
        test: { name: 'dom', environment: 'jsdom', include: ['test/dom/**/*.test.tsx'], setupFiles: ['test/dom/setup.ts'] },
      },
      // Opt-in measurement harness (DEV-180): run with `--project bench`. The default check runs only unit and dom.
      { test: { name: 'bench', environment: 'node', include: ['test/bench/**/*.test.ts', 'test/dom/bench/**/*.bench.tsx'], testTimeout: 120_000, fileParallelism: false } },
      { test: { name: 'e2e', environment: 'node', include: ['e2e/**/*.e2e.test.ts'], testTimeout: 60_000, hookTimeout: 60_000, fileParallelism: false } },
    ],
  },
});
