#!/usr/bin/env node
// Smoke test of the packaged Windows or macOS build (DEV-150, M9 stages 1 and 2a; SECURITY.md §14).
// Playwright cannot drive a build whose nodeCliInspect fuse is off (it always passes --inspect=0 and
// --remote-debugging-port=0), so this script starts the executable itself and checks it from outside.
//
// Usage (from app/, after `pnpm package:win` on Windows or `pnpm package:mac` on macOS):
//   node scripts/smoke-packaged.mjs [--dir release/win-unpacked | release/mac-arm64/<name>.app] [--out <folder for the results and screenshot>]
// On macOS the window screenshot (S4) is not taken: it is recorded as SKIP, not as a pass.
// Exit code: 0 when every check passes, 1 otherwise.
import { spawn, execFileSync } from 'node:child_process';
import { closeSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, renameSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { builtinModules } from 'node:module';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const isMac = process.platform === 'darwin';
const appDir = resolve(opt('--dir', isMac ? 'release/mac-arm64/MotionStudio AI.app' : 'release/win-unpacked'));
const outDir = opt('--out', undefined);
const EXE_NAME = isMac ? 'MotionStudio AI' : 'MotionStudio AI.exe';
// The folder that holds the executable, and the one that holds app.asar.
const exeDir = isMac ? join(appDir, 'Contents', 'MacOS') : appDir;
const resourcesDir = isMac ? join(appDir, 'Contents', 'Resources') : join(appDir, 'resources');
const exe = join(exeDir, EXE_NAME);
// A copy renamed like the development binary (security review F1): electron.exe on Windows, electron on macOS.
const RENAMED = isMac ? 'electron' : 'electron.exe';

if (process.platform !== 'win32' && !isMac) {
  console.error('smoke-packaged: Windows and macOS only');
  process.exit(1);
}
if (!existsSync(exe)) {
  console.error(`smoke-packaged: no packaged app; run \`pnpm ${isMac ? 'package:mac' : 'package:win'}\` first`);
  process.exit(1);
}

const results = [];
const record = (id, check, pass, detail) => {
  results.push({ id, check, result: pass ? 'PASS' : 'FAIL', detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id}  ${check}${detail ? `  (${detail})` : ''}`);
};
/** A check that does not apply on this platform: listed as SKIP, never as PASS, and not counted as a failure. */
const skip = (id, check, detail) => {
  results.push({ id, check, result: 'SKIP', detail });
  console.log(`SKIP  ${id}  ${check}${detail ? `  (${detail})` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const temps = [];
const tempDir = (prefix) => {
  const d = mkdtempSync(join(tmpdir(), prefix));
  temps.push(d);
  return d;
};

/** Starts the packaged app with its own user-data folder. */
function start(extraArgs = [], env = {}, executable = exe, userData = tempDir('ms-smoke-')) {
  const child = spawn(executable, [`--user-data-dir=${userData}`, ...extraArgs], {
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: isMac, // its own process group on macOS, so stop() can end the helpers too
  });
  let output = '';
  child.on('error', (e) => (output += `spawn error: ${e.message}\n`));
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  let exitCode;
  const exited = new Promise((r) =>
    child.on('exit', (code) => {
      exitCode = code;
      r(code);
    }),
  );
  return { child, userData, exited, output: () => output, ended: () => exitCode !== undefined };
}

function logLines(userData) {
  const file = join(userData, 'logs', 'main.log');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return { msg: l };
      }
    });
}

async function waitFor(predicate, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (predicate()) return true;
    await sleep(250);
  }
  return predicate();
}

/** Ends a process and its children (the app's helpers). */
function stop(app) {
  if (!app) return;
  // On macOS the helpers can outlive the main process, so the group is signalled even when it has ended.
  if (isMac) {
    const pid = app.child.pid;
    if (Number.isInteger(pid) && pid > 1) {
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
    return;
  }
  if (app.ended()) return;
  try {
    execFileSync('taskkill', ['/PID', String(app.child.pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {
    // already gone
  }
}

/** True when something answers HTTP on 127.0.0.1:port within 2 s. */
function answers(port) {
  return new Promise((r) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/json/version', timeout: 2000 }, (res) => {
      res.resume();
      r(true);
    });
    req.on('timeout', () => {
      req.destroy();
      r(false);
    });
    req.on('error', () => r(false));
  });
}

/**
 * Saves a PNG of the app's largest visible window only, drawn by the window itself (PrintWindow), so other
 * windows on the screen are never captured.
 */
function screenshot(pid, file) {
  const ps = `
Add-Type -AssemblyName System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class W {
 public delegate bool EnumProc(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
 [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
 public struct R { public int L, T, Rt, B; }
 public static IntPtr Largest(uint pid) {
  IntPtr best = IntPtr.Zero; long area = 0;
  EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); R r;
   if (p == pid && IsWindowVisible(h) && GetWindowRect(h, out r)) { long a = (long)(r.Rt - r.L) * (r.B - r.T); if (a > area) { area = a; best = h; } }
   return true; }, IntPtr.Zero);
  return best; } }
'@
[W]::SetProcessDPIAware() | Out-Null
$h = [W]::Largest(${pid})
if ($h -eq [IntPtr]::Zero) { exit 2 }
$r = New-Object W+R; [W]::GetWindowRect($h, [ref]$r) | Out-Null
$b = New-Object System.Drawing.Bitmap ($r.Rt - $r.L), ($r.B - $r.T)
$g = [System.Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc(); [W]::PrintWindow($h, $dc, 2) | Out-Null; $g.ReleaseHdc($dc)
$b.Save($env:MS_SMOKE_PNG, [System.Drawing.Imaging.ImageFormat]::Png)
`;
  // The file name goes through the environment, never into the script text (security review F6).
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
    stdio: 'ignore',
    env: { ...process.env, MS_SMOKE_PNG: file },
  });
}

/** An asar archive's JSON header and the byte offset where file contents start. */
function asarHeader(asarFile) {
  const fd = openSync(asarFile, 'r');
  const head = Buffer.alloc(16);
  readSync(fd, head, 0, 16, 0);
  const headerPickleSize = head.readUInt32LE(4);
  const jsonSize = head.readUInt32LE(12);
  const json = Buffer.alloc(jsonSize);
  readSync(fd, json, 0, jsonSize, 16);
  closeSync(fd);
  return { root: JSON.parse(json.toString('utf8')), base: 8 + headerPickleSize };
}

/** The header entry of a path inside the archive, or undefined. */
function asarEntry(root, pathParts) {
  let node = root;
  for (const part of pathParts) {
    node = node?.files?.[part];
    if (!node) return undefined;
  }
  return node;
}

/** The byte offset of a file's contents inside an asar archive. */
function asarOffset(asarFile, pathParts) {
  const { root, base } = asarHeader(asarFile);
  return base + Number(asarEntry(root, pathParts).offset);
}

/** A packed file's text. */
function asarText(asarFile, pathParts) {
  const { root, base } = asarHeader(asarFile);
  const entry = asarEntry(root, pathParts);
  const buf = Buffer.alloc(entry.size);
  const fd = openSync(asarFile, 'r');
  readSync(fd, buf, 0, entry.size, base + Number(entry.offset));
  closeSync(fd);
  return buf.toString('utf8');
}

/**
 * Packages the packaged code needs that the archive lacks (security review F5): every bare require() in
 * out/main and out/preload, and the dependencies of every packed package, must be in node_modules.
 */
function missingPackages(asarFile) {
  const { root } = asarHeader(asarFile);
  const builtins = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));
  const pkgName = (spec) => spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/');
  const wanted = new Map(); // package -> who needs it
  for (const dir of ['main', 'preload']) {
    for (const [name, entry] of Object.entries(asarEntry(root, ['out', dir])?.files ?? {})) {
      if (entry.files || !/\.(c?js|mjs)$/.test(name)) continue;
      for (const [, spec] of asarText(asarFile, ['out', dir, name]).matchAll(/require\(["']([^"'./][^"']*)["']\)/g)) {
        if (spec !== 'electron' && !builtins.has(spec)) wanted.set(pkgName(spec), `out/${dir}/${name}`);
      }
    }
  }
  const missing = [];
  const seen = new Set();
  const queue = [...wanted];
  while (queue.length) {
    const [pkg, by] = queue.shift();
    if (seen.has(pkg)) continue;
    seen.add(pkg);
    const parts = ['node_modules', ...pkg.split('/')];
    if (!asarEntry(root, [...parts, 'package.json'])) {
      missing.push(`${pkg} (needed by ${by})`);
      continue;
    }
    const deps = JSON.parse(asarText(asarFile, [...parts, 'package.json'])).dependencies ?? {};
    for (const dep of Object.keys(deps)) queue.push([dep, pkg]);
  }
  return { checked: [...seen], missing };
}

/**
 * Starts the app with a refused switch. Expected: it quits at once, never logs ready, and the port (when
 * there is one) never answers while it runs.
 */
async function refuses(id, check, switchArgs, port, executable = exe) {
  const app = start(switchArgs, {}, executable);
  running.push(app);
  let open = false;
  await waitFor(() => {
    if (port) void answers(port).then((a) => (open ||= a));
    return logLines(app.userData).some((l) => l.msg === 'ready') || app.ended();
  }, 30_000);
  if (port) open ||= await answers(port);
  const ready = logLines(app.userData).some((l) => l.msg === 'ready');
  const quit = app.ended();
  record(
    id,
    check,
    quit && !ready && !open,
    `${port ? (open ? `port ${port} answered; ` : 'port closed; ') : ''}${quit ? `app quit (exit ${app.child.exitCode})` : 'app still running'}${ready ? '; logged ready' : ''}`,
  );
  stop(app);
}

const running = [];
try {
  // S1-S4: a normal start.
  const main = start();
  running.push(main);
  const ready = await waitFor(() => logLines(main.userData).some((l) => l.msg === 'ready'), 30_000);
  const lines = logLines(main.userData);
  const starting = lines.find((l) => l.msg === 'starting');
  record('S1', 'starts in production mode and logs ready', ready && starting?.extra?.mode === 'production', `mode=${starting?.extra?.mode ?? 'none'}`);
  const lookup = lines.find((l) => l.msg === 'tool lookup');
  const encoders = lines.find((l) => l.msg === 'export encoders');
  // A build that bundles FFmpeg (macOS since DEV-033 stage 2b) must find both tools in resources/bin and list the
  // platform's H.264 encoder and aac; a build without it (Windows until B-05) must find none and block export.
  const bundled = existsSync(join(resourcesDir, 'bin', 'ffmpeg'));
  record(
    'S2',
    bundled
      ? 'the bundled FFmpeg and ffprobe are found in resources/bin and export has its encoders (DEC-044 item 2)'
      : 'no FFmpeg is found and export is blocked until DEV-033 (DEC-044 item 2)',
    bundled
      ? lookup?.extra?.ffmpeg === true && lookup?.extra?.ffprobe === true && encoders?.extra?.available === true
      : lookup?.extra?.ffmpeg === false && lookup?.extra?.ffprobe === false && encoders?.extra?.available === false,
    `ffmpeg=${lookup?.extra?.ffmpeg} ffprobe=${lookup?.extra?.ffprobe} encoders=${encoders?.extra?.available}`,
  );
  await sleep(3000);
  const errors = logLines(main.userData).filter((l) => l.level === 'error');
  record('S3', 'no error in the log after start', errors.length === 0, errors.map((e) => e.msg).join('; '));
  if (outDir && isMac) {
    skip('S4', 'window screenshot saved for a visual check', 'not taken on macOS');
  } else if (outDir) {
    mkdirSync(outDir, { recursive: true });
    try {
      screenshot(main.child.pid, resolve(outDir, 'smoke-window.png'));
      record('S4', 'window screenshot saved for a visual check', true, 'smoke-window.png');
    } catch {
      record('S4', 'window screenshot saved for a visual check', false, 'no main window');
    }
  }

  // S5: a second launch with the same user data hands over to the first and quits.
  const second = start([], {}, exe, main.userData);
  running.push(second);
  const secondQuit = await waitFor(second.ended, 15_000);
  record('S5', 'a second launch quits and the first keeps running', secondQuit && !main.ended(), `second exit=${secondQuit}`);
  stop(second);
  stop(main);

  // S6: remote debugging (SECURITY.md §14 item 8). Chromium also reads switches written with - or / on
  // Windows, and port 0 picks a free port, so each form is tried (security review F4).
  await refuses('S6a', 'a packaged build refuses --remote-debugging-port', ['--remote-debugging-port=9333'], 9333);
  await refuses('S6b', 'a packaged build refuses -remote-debugging-port', ['-remote-debugging-port=9337'], 9337);
  if (isMac) {
    // The "/" switch form is a Windows one. Observed on macOS (2026-12-19): the app may start and keep running,
    // so only SECURITY.md §14 item 8 is checked: nothing answers on the port. Why it stays closed is not verified.
    const slash = start(['/remote-debugging-port=9338']);
    running.push(slash);
    await waitFor(() => logLines(slash.userData).some((l) => l.msg === 'ready') || slash.ended(), 30_000);
    await sleep(2000);
    const slashOpen = await answers(9338);
    record('S6c', 'a packaged build never opens a port for /remote-debugging-port', !slashOpen, `${slashOpen ? 'port 9338 answered' : 'port closed'}; ${slash.ended() ? `app quit (exit ${slash.child.exitCode})` : 'app still running'}`);
    stop(slash);
  } else {
    await refuses('S6c', 'a packaged build refuses /remote-debugging-port', ['/remote-debugging-port=9338'], 9338);
  }
  await refuses('S6d', 'a packaged build refuses --remote-debugging-port=0', ['--remote-debugging-port=0']);
  await refuses('S6e', 'a packaged build refuses --remote-debugging-pipe', ['--remote-debugging-pipe']);

  // S7: the Node inspector (nodeCliInspect fuse off). Expected: no answer.
  const ins = start(['--inspect=9334']);
  running.push(ins);
  await waitFor(() => logLines(ins.userData).some((l) => l.msg === 'ready') || ins.ended(), 30_000);
  const insOpen = await answers(9334);
  record('S7', 'the --inspect switch is ignored (nodeCliInspect fuse)', !insOpen, insOpen ? 'port 9334 answered' : 'no answer');
  stop(ins);

  // S8: ELECTRON_RUN_AS_NODE (runAsNode fuse off). Expected: the script does not run.
  const node = start(['-e', 'process.stdout.write("RAN_AS_NODE")'], { ELECTRON_RUN_AS_NODE: '1' });
  running.push(node);
  await sleep(5000);
  record('S8', 'ELECTRON_RUN_AS_NODE does not run a script (runAsNode fuse)', !node.output().includes('RAN_AS_NODE'));
  stop(node);

  // S9: NODE_OPTIONS (nodeOptions fuse off). A --require of a missing file would stop Node; the app must start.
  const no = start([], { NODE_OPTIONS: '--require=./does-not-exist.js' });
  running.push(no);
  const noReady = await waitFor(() => logLines(no.userData).some((l) => l.msg === 'ready'), 30_000);
  record('S9', 'NODE_OPTIONS is ignored (nodeOptions fuse)', noReady);
  stop(no);

  // S11: everything the packaged code requires is packed (security review F5).
  const packed = missingPackages(join(resourcesDir, 'app.asar'));
  record('S11', 'every package the main and preload code require is in app.asar', packed.missing.length === 0, packed.missing.length ? `missing: ${packed.missing.join(', ')}` : `checked: ${packed.checked.join(', ') || 'none'}`);

  // S12: a copy renamed to electron.exe (electron on macOS) is still treated as packaged (security review F1): app.isPackaged
  // is false for that name, so the app also reads where it was loaded from (an .asar).
  const copy = join(tempDir('ms-smoke-app-'), isMac ? 'app.app' : 'app');
  cpSync(appDir, copy, { recursive: true, verbatimSymlinks: true });
  const copyExeDir = isMac ? join(copy, 'Contents', 'MacOS') : copy;
  const copyResources = isMac ? join(copy, 'Contents', 'Resources') : join(copy, 'resources');
  const renamed = join(copyExeDir, RENAMED);
  renameSync(join(copyExeDir, EXE_NAME), renamed);
  const ren = start([], {}, renamed);
  running.push(ren);
  const renReady = await waitFor(() => logLines(ren.userData).some((l) => l.msg === 'ready'), 30_000);
  const renMode = logLines(ren.userData).find((l) => l.msg === 'starting')?.extra?.mode ?? 'none';
  record('S12a', `a copy renamed to ${RENAMED} starts in production mode`, renReady && renMode === 'production', `mode=${renMode}`);
  stop(ren);
  await refuses('S12b', `a copy renamed to ${RENAMED} refuses --remote-debugging-port`, ['--remote-debugging-port=9336'], 9336, renamed);
  await sleep(1500);
  renameSync(renamed, join(copyExeDir, EXE_NAME));

  // S10: a changed app.asar is refused (embedded asar integrity and only-load-from-asar fuses). The change
  // is one byte inside out/main/index.js, which is read at every start; Electron checks a file's block
  // hashes when the file is read, so a change in a file that is never read would not be noticed.
  const asar = join(copyResources, 'app.asar');
  const at = asarOffset(asar, ['out', 'main', 'index.js']) + 200;
  const fd = openSync(asar, 'r+');
  const byte = Buffer.alloc(1);
  readSync(fd, byte, 0, 1, at);
  writeSync(fd, Buffer.from([byte[0] === 0x20 ? 0x09 : 0x20]), 0, 1, at);
  closeSync(fd);
  const tampered = start([], {}, join(copyExeDir, EXE_NAME));
  running.push(tampered);
  const quit = await waitFor(tampered.ended, 20_000);
  const tamperedReady = logLines(tampered.userData).some((l) => l.msg === 'ready');
  record('S10', 'a changed app.asar does not start (asar integrity fuses)', quit && !tamperedReady, `exited=${quit} exit=${tampered.child.exitCode} ready=${tamperedReady}; cause not isolated (the code seal of the copy is also changed)`);
  stop(tampered);
} finally {
  for (const r of running) stop(r);
  await sleep(1500);
  for (const d of temps) rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

if (outDir) mkdirSync(outDir, { recursive: true });
if (outDir) writeFileSync(resolve(outDir, 'smoke-results.json'), JSON.stringify({ app: EXE_NAME, results }, null, 2) + '\n');
const failed = results.filter((r) => r.result === 'FAIL').length;
const skipped = results.filter((r) => r.result === 'SKIP').length;
console.log(`smoke-packaged: ${results.length - failed - skipped} passed, ${failed} failed, ${skipped} skipped`);
process.exit(failed ? 1 : 0);
