import { defineConfig } from "vitest/config";
// Files run one at a time: the suites launch Electron, spawn and kill processes and take timings,
// and running them in parallel both skews measurements and produced one unexplained failure (TE-10 notes).
export default defineConfig({ test: { fileParallelism: false } });
