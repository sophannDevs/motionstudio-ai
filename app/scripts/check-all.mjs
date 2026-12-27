// Every check that needs no build, in one command, with each exit code. It runs all of them even after a failure.
// Desktop (e2e) tests are not included: they need a build and open the app.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('..', import.meta.url));
const repo = fileURLToPath(new URL('../..', import.meta.url));
const node = process.execPath;
const python = process.platform === 'win32' ? 'python' : 'python3';

const tsc = (name) => [`type check: ${name}`, ['node_modules/typescript/bin/tsc', '-p', `tsconfig.${name}.json`, '--noEmit']];
// The app code checks, each run with Node from app/.
const code = [
  ...['shared', 'node', 'web', 'e2e'].map(tsc),
  ['import rules', ['scripts/check-imports.mjs']],
  ['unit and DOM tests', ['node_modules/vitest/vitest.mjs', 'run', '--project', 'unit', '--project', 'dom']],
];
// Gate G3 (scripts/harness/run_gates.py) asks for this list, so there is only one. It also builds the app.
if (process.argv.includes('--list-code')) {
  console.log(JSON.stringify([...code, ['production build', ['node_modules/electron-vite/bin/electron-vite.js', 'build']]]));
  process.exit(0);
}

const checks = [
  ...code.map(([name, args]) => [name, app, node, args]),
  ['docs', repo, python, ['tools/docs/check_docs.py']],
  ['IDs', repo, python, ['scripts/harness/check_ids.py']],
  ['index', repo, python, ['scripts/harness/check_index.py']],
  ['design baseline', repo, python, ['design/tools/verify/verify_package.py', '--no-write']],
  ['harness tests', repo, python, ['-m', 'unittest', 'discover', '-s', 'tests/harness']],
];

const results = checks.map(([name, cwd, command, args]) => {
  console.log(`\n== ${name}`);
  const run = spawnSync(command, args, { cwd, stdio: 'inherit' });
  // A check that could not start or was killed has no exit code: it is a failure, never a pass.
  return [name, run.status ?? 1];
});

console.log('\nSummary');
for (const [name, code] of results) console.log(`${code === 0 ? 'PASS' : 'FAIL'}  exit ${code}  ${name}`);
process.exitCode = results.every(([, code]) => code === 0) ? 0 : 1;
