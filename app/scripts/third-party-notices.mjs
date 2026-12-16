#!/usr/bin/env node
// Third-party notices from the installed production packages, for review (LICENSES.md LIC-02, LIC-03;
// RELEASE_PROCESS.md §3 item 6; DEV-151). Walks `dependencies` from app/package.json with Node's package
// lookup, so it works with pnpm's linked node_modules, and copies each package's licence and notice files.
// Packages that hold only type declarations are listed but not copied: nothing of them ships. A dev
// dependency is added when its licence banner is in the built out/ folder (run `pnpm build` first); a
// bundled package without such a banner is not found, so the review compares the notices with out/.
//
// Usage (from app/): node scripts/third-party-notices.mjs [--out release/third-party-notices.txt]
// Exit code: 0, or 1 when a shipped package has no licence file (the notices are then incomplete).
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = resolve(outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : 'release/third-party-notices.txt');
const appDir = resolve('.');
const appPkg = JSON.parse(readFileSync(join(appDir, 'package.json'), 'utf8'));

const LICENCE_FILE = /^(licen[cs]e|copying|notice)(\.|-|$)/i;
const TYPE_ONLY_IGNORED = /^(package\.json|readme(\..*)?|changelog(\..*)?|(licen[cs]e|copying|notice)(\..*)?)$/i;

/** Node's lookup: the nearest node_modules/<name> above `fromDir`. */
function findPackage(name, fromDir) {
  for (let dir = fromDir; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', ...name.split('/'));
    if (existsSync(join(candidate, 'package.json'))) return realpathSync(candidate);
    if (dirname(dir) === dir) return undefined;
  }
}

/** True when every file in the package, apart from metadata, is a type declaration. */
function typeOnly(dir) {
  const files = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else files.push(relative(dir, p));
    }
  };
  walk(dir);
  const code = files.filter((f) => !(f === f.split(/[\\/]/).pop() && TYPE_ONLY_IGNORED.test(f)));
  return code.length > 0 && code.every((f) => /\.d\.(c|m)?ts$/.test(f));
}

const found = new Map(); // realpath -> entry
const missing = [];
const queue = Object.keys(appPkg.dependencies ?? {}).map((name) => [name, appDir, 'app']);
while (queue.length) {
  const [name, from, by] = queue.shift();
  const dir = findPackage(name, from);
  if (!dir) {
    missing.push(`${name} (needed by ${by})`);
    continue;
  }
  if (found.has(dir)) continue;
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const licenceFiles = readdirSync(dir).filter((f) => LICENCE_FILE.test(f) && statSync(join(dir, f)).isFile());
  found.set(dir, {
    name: pkg.name,
    version: pkg.version,
    license: typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? 'UNKNOWN'),
    licenceFiles,
    typeOnly: typeOnly(dir),
    dir,
  });
  const optional = Object.keys(pkg.optionalDependencies ?? {});
  for (const dep of [...Object.keys(pkg.dependencies ?? {}), ...optional]) {
    if (optional.includes(dep) && !findPackage(dep, dir)) continue; // optional and not installed
    queue.push([dep, dir, pkg.name]);
  }
}

// Build-time packages whose code ends up in the bundle carry a `/*! name vX.Y.Z | Licence */` banner there
// (Tailwind CSS does, in the renderer's CSS). Add a direct dev dependency when its banner is in out/.
const bundled = [];
const outDir = join(appDir, 'out');
if (existsSync(outDir)) {
  const banners = new Set();
  const scan = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) scan(p);
      else if (/\.(c?js|mjs|css)$/.test(e.name)) {
        for (const [, name] of readFileSync(p, 'utf8').matchAll(/\/\*!\s*(@?[a-z0-9][\w./-]*)\s+v\d/gi)) banners.add(name.toLowerCase());
      }
    }
  };
  scan(outDir);
  for (const name of Object.keys(appPkg.devDependencies ?? {})) {
    if (!banners.has(name.toLowerCase())) continue;
    const dir = findPackage(name, appDir);
    if (!dir || found.has(dir)) continue;
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const licenceFiles = readdirSync(dir).filter((f) => LICENCE_FILE.test(f) && statSync(join(dir, f)).isFile());
    const license = typeof pkg.license === 'string' ? pkg.license : (pkg.license?.type ?? 'UNKNOWN');
    found.set(dir, { name: pkg.name, version: pkg.version, license, licenceFiles, typeOnly: false, dir });
    bundled.push(`${pkg.name}@${pkg.version}`);
  }
} else {
  console.error('third-party-notices: no out/ folder, so bundled build-time packages were not looked for; run `pnpm build` first');
}

const entries = [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
const shipped = entries.filter((e) => !e.typeOnly);
const noLicenceFile = shipped.filter((e) => e.licenceFiles.length === 0);

const lines = [
  `Third-party notices for ${appPkg.name} ${appPkg.version}`,
  'DRAFT for review (DEV-151). Generated from the installed production packages by app/scripts/third-party-notices.mjs.',
  "Electron's own notices (Electron, Chromium, Node.js and their components) ship with the app as LICENSE.electron.txt and LICENSES.chromium.html.",
  '',
  ...shipped.map((e) => `- ${e.name} ${e.version} (${e.license})`),
  '',
];
for (const e of shipped) {
  lines.push('='.repeat(78), `${e.name} ${e.version}`, `License: ${e.license}`, '='.repeat(78));
  if (e.licenceFiles.length === 0) lines.push('(no licence file in the package; review needed)', '');
  for (const f of e.licenceFiles) lines.push(`--- ${f}`, readFileSync(join(e.dir, f), 'utf8').trimEnd(), '');
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, lines.join('\n') + '\n');

const byLicence = {};
for (const e of shipped) byLicence[e.license] = (byLicence[e.license] ?? 0) + 1;
console.log(
  JSON.stringify(
    {
      out: relative(appDir, out),
      packages: entries.length,
      shipped: shipped.length,
      typeOnly: entries.filter((e) => e.typeOnly).map((e) => `${e.name}@${e.version}`),
      bundledBuildTime: bundled,
      byLicence,
      noLicenceFile: noLicenceFile.map((e) => `${e.name}@${e.version} (${e.license})`),
      missing,
    },
    null,
    2,
  ),
);
process.exit(noLicenceFile.length || missing.length ? 1 : 0);
