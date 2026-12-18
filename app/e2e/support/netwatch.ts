// Network monitoring across the MVP scenario (MODEL-04 AC1, TEST_PLAN TC-005), in two layers that do not trust each other:
// 1. Inside the app: observers the test injects into the main process through Playwright (nothing of this ships in the
//    app): every request the session sends, every Node socket connect and every DNS lookup, as host and port only.
//    The renderer's own requests are recorded by the scenario (`page.context().on('request')`).
// 2. Outside the app: macOS's built-in `nettop` samples every socket of the app's processes and of FFmpeg. Pass: no
//    connection to a non-local address. Nothing is installed; `nettop` and `ps` come with macOS.
import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { ElectronApplication } from 'playwright';

export interface NetEvent {
  kind: 'request' | 'connect' | 'dns' | 'http';
  /** An origin or a host:port. Never a path or a query. */
  target: string;
}

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|::1|\[::1\]|0\.0\.0\.0|::|)$/;
const LOCAL_ORIGIN = /^(app|ms-media|devtools|data|blob):/;

/** True when the event stays on this machine: an app scheme, a loopback address, a pipe or a socket file. */
export function isLocalEvent(e: NetEvent): boolean {
  if (LOCAL_ORIGIN.test(e.target) || e.target.startsWith('ipc:')) return true;
  const host = e.target.replace(/^[a-z]+:\/\//, '').replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  return LOCAL_HOST.test(host);
}

/**
 * Installs the main-process observers; every event is appended to `logFile` as a JSON line, so a kill does not lose it.
 * It replaces no listener the app registered (the app uses webRequest.onBeforeRequest; this uses onSendHeaders).
 */
export async function hookMainNetwork(app: ElectronApplication, logFile: string): Promise<void> {
  await app.evaluate(({ session }, file) => {
    const req = (process as unknown as { mainModule: { require: (m: string) => any } }).mainModule.require; // eslint-disable-line @typescript-eslint/no-explicit-any
    const fs = req('node:fs');
    const write = (kind: string, target: string) => fs.appendFileSync(file, JSON.stringify({ kind, target }) + '\n');
    const origin = (u: string) => {
      try {
        const x = new URL(u);
        return x.protocol === 'file:' ? 'file:' : `${x.protocol}//${x.host}`;
      } catch {
        return 'unparseable';
      }
    };
    session.defaultSession.webRequest.onSendHeaders((d) => write('request', origin(d.url)));
    const net = req('node:net');
    const connect = net.Socket.prototype.connect;
    net.Socket.prototype.connect = function (this: unknown, ...a: any[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
      const o = a[0];
      if (o && typeof o === 'object' && 'path' in o) write('connect', 'ipc:socket');
      else if (typeof o === 'object' && o) write('connect', `${o.host ?? 'localhost'}:${o.port}`);
      else if (typeof o === 'string' && Number.isNaN(Number(o))) write('connect', 'ipc:socket');
      else write('connect', `${typeof a[1] === 'string' ? a[1] : 'localhost'}:${o}`);
      return connect.apply(this, a);
    };
    const dns = req('node:dns');
    const lookup = dns.lookup;
    dns.lookup = function (this: unknown, host: string, ...a: unknown[]) {
      write('dns', host);
      return lookup.call(this, host, ...a);
    };
    for (const m of ['http', 'https']) {
      const mod = req(`node:${m}`);
      for (const fn of ['request', 'get']) {
        const orig = mod[fn];
        mod[fn] = function (this: unknown, ...a: any[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
          const u = a[0];
          write('http', typeof u === 'string' || u instanceof URL ? origin(String(u)) : `${m}://${u?.hostname ?? u?.host ?? 'localhost'}`);
          return orig.apply(this, a);
        };
      }
    }
  }, logFile);
}

/** What the main-process observers wrote, across every launch of the scenario. */
export function readMainEvents(logFile: string): NetEvent[] {
  if (!existsSync(logFile)) return [];
  return readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as NetEvent);
}

export interface Socket {
  process: string;
  pid: number;
  proto: string;
  local: string;
  remote: string;
  iface: string;
}
export interface NettopSummary {
  samples: number;
  processes: string[];
  /** Sockets of the watched processes, one per distinct connection. */
  sockets: Socket[];
  /** Sockets with a named remote address that is not loopback: the failures. */
  nonLocal: Socket[];
  /** Sockets bound but not connected (a listener or an unconnected UDP socket): no remote, so not a connection. */
  unconnected: number;
  /** How many processes below the test run were watched by pid (the app's main, renderer, GPU and network processes, FFmpeg). */
  watchedPids?: number;
}

const ADDR = /^(tcp|udp)[46]? (.+?)<->(.+)$/;
/** A remote that is loopback, or not connected at all. */
const remoteIsLocal = (r: string) => /^(127\.|\[?::1\]?|localhost|::1)/i.test(r);
const remoteIsNone = (r: string) => /^\*[:.](\*|\d+)$/.test(r);

/**
 * Reads `nettop -x` CSV. A process row is `name.pid`; the socket rows after it belong to it. Only the processes whose
 * pid is in `pids`, or whose name starts with ffmpeg or ffprobe, are kept.
 */
export function parseNettop(csv: string, pids: ReadonlySet<number>): NettopSummary {
  const sockets = new Map<string, Socket>();
  const procs = new Set<string>();
  let samples = 0;
  let unconnected = 0;
  let cur: { name: string; pid: number } | null = null;
  for (const line of csv.split('\n')) {
    const c = line.split(',');
    if (c[0] === 'time') {
      samples++;
      continue;
    }
    const label = c[1] ?? '';
    const proc = /^(.*)\.(\d+)$/.exec(label);
    if (proc && !ADDR.test(label)) {
      const pid = Number(proc[2]);
      const keep = pids.has(pid) || /^(ffmpeg|ffprobe)$/.test(proc[1]!);
      cur = keep ? { name: proc[1]!, pid } : null;
      if (cur) procs.add(`${cur.name}.${cur.pid}`);
      continue;
    }
    const m = ADDR.exec(label);
    if (!m || !cur) continue;
    const [, proto, local, remote] = m as unknown as [string, string, string, string];
    if (remoteIsNone(remote)) {
      unconnected++;
      continue;
    }
    const s: Socket = { process: cur.name, pid: cur.pid, proto, local, remote, iface: c[2] ?? '' };
    sockets.set(`${s.pid}|${s.proto}|${s.local}|${s.remote}`, s);
  }
  const all = [...sockets.values()];
  return { samples, processes: [...procs].sort(), sockets: all, nonLocal: all.filter((s) => !remoteIsLocal(s.remote)), unconnected };
}

/** The CSV reduced to the watched processes (same selection as parseNettop), so the kept capture holds no other process of the machine. */
export function filterNettop(csv: string, pids: ReadonlySet<number>): string {
  const out: string[] = [];
  let keep = false;
  for (const line of csv.split('\n')) {
    const c = line.split(',');
    if (c[0] === 'time') {
      out.push(line);
      keep = false;
      continue;
    }
    const label = c[1] ?? '';
    const proc = /^(.*)\.(\d+)$/.exec(label);
    if (proc && !ADDR.test(label)) keep = pids.has(Number(proc[2])) || /^(ffmpeg|ffprobe)$/.test(proc[1]!);
    if (keep) out.push(line);
  }
  return out.join('\n') + '\n';
}

/** The pids that descend from `root` in a `ps -A -o pid=,ppid=` listing, `root` included. */
export function descendants(ps: string, root: number): Set<number> {
  const kids = new Map<number, number[]>();
  for (const line of ps.split('\n')) {
    const [p, pp] = line.trim().split(/\s+/).map(Number);
    if (p === undefined || pp === undefined || Number.isNaN(p)) continue;
    kids.set(pp, [...(kids.get(pp) ?? []), p]);
  }
  const out = new Set<number>([root]);
  for (const p of out) for (const k of kids.get(p) ?? []) out.add(k);
  return out;
}

export interface Netwatch {
  /** Stops sampling and returns what `nettop` saw. `csvFile` keeps the raw capture. */
  stop: () => Promise<NettopSummary>;
}

/** Starts `nettop` on every TCP and UDP socket, once a second, and polls the process tree below this process. */
export function startNettop(csvFile: string): Netwatch {
  const pids = new Set<number>();
  const poll = () => {
    try {
      const ps = execFileSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' });
      for (const p of descendants(ps, process.pid)) pids.add(p);
    } catch {
      /* a sample is missed, the next one will do */
    }
  };
  poll();
  const timer = setInterval(poll, 500);
  writeFileSync(csvFile, '');
  // One `nettop -L 1` per second, not one long `-L 0`: a piped nettop buffers its output, so a kill would lose the tail.
  let stopped = false;
  let running: Promise<void> = Promise.resolve();
  const sample = () => {
    running = running.then(
      () =>
        new Promise<void>((resolve) => {
          execFile('nettop', ['-x', '-L', '1', '-s', '1'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }, (err, out) => {
            if (!err && out) appendFileSync(csvFile, out);
            resolve();
          });
        }),
    );
  };
  sample();
  const sampler = setInterval(() => {
    if (!stopped) sample();
  }, 1000);
  return {
    stop: async () => {
      stopped = true;
      clearInterval(sampler);
      await running;
      clearInterval(timer);
      poll();
      const raw = readFileSync(csvFile, 'utf8');
      writeFileSync(csvFile, filterNettop(raw, pids));
      return { ...parseNettop(raw, pids), watchedPids: pids.size };
    },
  };
}
