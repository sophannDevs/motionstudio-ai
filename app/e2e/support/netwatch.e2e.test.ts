// The parsers behind the scenario's network monitoring (DEV-162, MODEL-04 AC1): they must flag a remote connection and pass loopback.
import { describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { descendants, isLocalEvent, parseNettop, startNettop } from './netwatch';

const csv = [
  'time,,interface,type,bytes_in,bytes_out,rcvsize,tc_class,arch,',
  '10:00:00.1,Electron.100,,,0,0,,,,',
  '10:00:00.1,tcp4 127.0.0.1:5000<->127.0.0.1:6000,lo0,Loop,1,1,1,BE,so,',
  '10:00:00.1,udp4 *:5353<->*:*,en0,ExWiFi,1,1,1,CTL,so,',
  '10:00:00.1,Other.200,,,0,0,,,,',
  '10:00:00.1,tcp4 10.0.0.2:5<->93.184.216.34:443,en0,ExWiFi,1,1,1,BE,so,',
  '10:00:00.1,ffmpeg.300,,,0,0,,,,',
  '10:00:00.1,tcp6 ::1.7000<->::1.7001,lo0,Loop,1,1,1,BE,so,',
  'time,,interface,type,bytes_in,bytes_out,rcvsize,tc_class,arch,',
  '10:00:01.1,Electron.100,,,0,0,,,,',
  '10:00:01.1,tcp4 10.0.0.2:6<->93.184.216.34:443,en0,ExWiFi,1,1,1,BE,so,',
].join('\n');

describe('parseNettop', () => {
  it('keeps the app’s processes and FFmpeg, passes loopback, and flags a remote address', () => {
    const r = parseNettop(csv, new Set([100]));
    expect(r.samples).toBe(2);
    expect(r.processes).toEqual(['Electron.100', 'ffmpeg.300']);
    expect(r.unconnected).toBe(1);
    expect(r.sockets.map((s) => s.remote).sort()).toEqual(['127.0.0.1:6000', '93.184.216.34:443', '::1.7001']);
    expect(r.nonLocal.map((s) => s.process)).toEqual(['Electron']);
  });
  it('ignores a process that is not the app’s', () => {
    expect(parseNettop(csv, new Set()).processes).toEqual(['ffmpeg.300']);
  });
});

describe('descendants and isLocalEvent', () => {
  it('walks the process tree', () => {
    expect([...descendants('1 0\n2 1\n3 2\n4 9\n', 1)].sort()).toEqual([1, 2, 3]);
  });
  it('judges events by host only', () => {
    for (const t of ['app://bundle', 'ms-media://x', 'localhost:9222', '127.0.0.1:80', 'ipc:socket', 'http://[::1]:5173']) expect(isLocalEvent({ kind: 'request', target: t }), t).toBe(true);
    for (const t of ['https://example.com', 'example.com:443', 'http://8.8.8.8']) expect(isLocalEvent({ kind: 'request', target: t }), t).toBe(false);
  });
});

describe.skipIf(process.platform !== 'darwin')('nettop, live (the positive control for the scenario\'s "0 sockets")', () => {
  it('sees a socket held by a child of the test process', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'nettop-'));
    const code = "const n=require('net');const s=n.createServer(c=>c.on('data',()=>{})).listen(0,'127.0.0.1',()=>{const c=n.connect(s.address().port,'127.0.0.1',()=>setInterval(()=>c.write('x'),200));});setTimeout(()=>process.exit(0),6000)";
    const child = spawn(process.execPath, ['-e', code], { stdio: 'ignore' });
    try {
      const w = startNettop(path.join(dir, 'n.csv'));
      await new Promise((r) => setTimeout(r, 4000));
      const r = await w.stop();
      expect(r.sockets.some((x) => x.pid === child.pid && /^(127\.|localhost)/.test(x.remote)), JSON.stringify(r.sockets.slice(0, 3))).toBe(true);
      expect(r.nonLocal).toEqual([]);
    } finally {
      child.kill();
      rmSync(dir, { recursive: true, force: true });
    }
  }, 20_000);
});
