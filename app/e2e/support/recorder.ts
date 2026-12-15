// Records what the scenario measures. A value with no threshold is written down, not judged (MVP_SCOPE §4); the
// results file goes to a temporary folder and is never committed. A step that cannot be checked says NOT VERIFIED.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export interface Entry {
  step: string;
  name: string;
  value: number | string | boolean;
  unit?: string;
  note?: string;
}
export class Recorder {
  readonly entries: Entry[] = [];
  constructor(private readonly file: string) {}
  measure(step: string, name: string, value: Entry['value'], unit?: string, note?: string): void {
    const e: Entry = { step, name, value, ...(unit ? { unit } : {}), ...(note ? { note } : {}) };
    this.entries.push(e);
    console.log(`[scenario] step ${step}: ${name} = ${value}${unit ? ` ${unit}` : ''}${note ? ` (${note})` : ''}`);
  }
  notVerified(step: string, name: string, why: string): void {
    this.measure(step, name, 'NOT VERIFIED', undefined, why);
  }
  /** Runs `fn` and records its wall-clock time in milliseconds. */
  async time<T>(step: string, name: string, fn: () => Promise<T>): Promise<T> {
    const t0 = performance.now();
    try {
      return await fn();
    } finally {
      this.measure(step, name, Math.round(performance.now() - t0), 'ms');
    }
  }
  write(): void {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify({ platform: process.platform, entries: this.entries }, null, 2));
  }
}
