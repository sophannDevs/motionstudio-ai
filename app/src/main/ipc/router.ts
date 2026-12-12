// The IPC router (IPC_SPEC §4 steps 1 to 5). No Electron import, so it is unit-testable.
import {
  CHANNELS,
  IPC_LIMITS,
  appError,
  fail,
  type ChannelDef,
  type ChannelName,
  type Result,
  type WindowRole,
} from '../../shared/schema';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** True if any own key anywhere in the value is __proto__, constructor or prototype (SR-14). */
export function hasForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > 64) return true;
  if (value === null || typeof value !== 'object') return false;
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key === 'string' && FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKey((value as Record<PropertyKey, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

export function serializedBytes(value: unknown): number {
  if (value === undefined) return 0;
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/** Who sent a call. The resolver returns null for any frame the app did not create (step 1). */
export interface SenderInfo {
  windowId: number;
  role: WindowRole;
}
export type SenderResolver<F> = (frame: F) => SenderInfo | null;

export type Handler = (input: unknown, sender: SenderInfo) => Promise<Result<unknown>> | Result<unknown>;
export type SendHandler = (input: unknown, sender: SenderInfo) => void;

export interface RouterLog {
  warn(scope: string, msg: string, extra?: Record<string, unknown>): void;
  error(scope: string, msg: string, extra?: Record<string, unknown>): void;
}

export interface RouterDeps<F> {
  resolveSender: SenderResolver<F>;
  invokeHandlers: Partial<Record<ChannelName, Handler>>;
  sendHandlers: Partial<Record<ChannelName, SendHandler>>;
  /** D3: main shows its own confirmation; the renderer cannot confirm (IPC_SPEC §5). */
  confirmD3: (channel: ChannelName, input: unknown, sender: SenderInfo) => Promise<boolean>;
  /** D2: every grant and open project the call names must belong to the sender (IPC_SPEC §5, §6). */
  authorizeD2: (channel: ChannelName, input: unknown, sender: SenderInfo) => boolean;
  log: RouterLog;
  now?: () => number;
  /** Development builds also parse every response (step 5). */
  checkResponses: boolean;
  channels?: Record<string, ChannelDef>;
}

/** A fixed-window counter per key: at most `limit` events per second. */
class RateCounter {
  private readonly windows = new Map<string, { start: number; count: number }>();
  hit(key: string, limit: number, now: number): boolean {
    const w = this.windows.get(key);
    if (!w || now - w.start >= 1000) {
      this.windows.set(key, { start: now, count: 1 });
      return true;
    }
    w.count += 1;
    return w.count <= limit;
  }
}

export function createRouter<F>(deps: RouterDeps<F>) {
  const channels: Record<string, ChannelDef> = deps.channels ?? CHANNELS;
  const now = deps.now ?? Date.now;
  const rate = new RateCounter();
  const inFlight = new Map<number, number>();
  const droppedLogs = new Map<number, number>();

  function check(channel: string, frame: F, payload: unknown, kind: ChannelDef['kind']) {
    const def = Object.hasOwn(channels, channel) ? channels[channel] : undefined;
    if (!def || def.kind !== kind) return { error: fail('E_DENIED', { message: 'Unknown request.' }) } as const;
    const sender = deps.resolveSender(frame);
    if (!sender || !def.windows.includes(sender.role)) {
      deps.log.warn('ipc', 'sender refused', { channel });
      return { error: fail('E_SENDER') } as const;
    }
    if (serializedBytes(payload) > def.maxBytes || hasForbiddenKey(payload)) {
      return { error: fail('E_INVALID', { details: { problems: ['payload refused'] } }) } as const;
    }
    const parsed = def.request.safeParse(payload);
    if (!parsed.success) {
      const problems = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.') || '(root)'}: ${i.code}`);
      return { error: fail('E_INVALID', { details: { problems } }) } as const;
    }
    return { def, sender, input: parsed.data as unknown } as const;
  }

  async function invoke(channel: string, frame: F, payload: unknown): Promise<Result<unknown>> {
    const c = check(channel, frame, payload, 'invoke');
    if ('error' in c) return c.error;
    const { def, sender, input } = c;
    const name = channel as ChannelName;

    const flying = inFlight.get(sender.windowId) ?? 0;
    if (flying >= IPC_LIMITS.inFlightPerWindow) return fail('E_RATE');
    if (def.level !== 'D0' && !rate.hit(`${sender.windowId}:${channel}`, IPC_LIMITS.d1PerSecondPerChannel, now())) {
      return fail('E_RATE');
    }

    const handler = deps.invokeHandlers[name];
    if (!handler) {
      deps.log.error('ipc', 'channel has no handler', { channel });
      return fail('E_INTERNAL');
    }

    inFlight.set(sender.windowId, flying + 1);
    try {
      if ((def.level === 'D2' || def.level === 'D3') && !deps.authorizeD2(name, input, sender)) return fail('E_GRANT');
      if (def.level === 'D3' && !(await deps.confirmD3(name, input, sender))) return fail('E_DENIED');
      const result = await handler(input, sender);
      if (deps.checkResponses && result.ok && def.kind === 'invoke') {
        const res = def.response.safeParse(result.value);
        if (!res.success) {
          deps.log.error('ipc', 'response failed its schema', { channel });
          return fail('E_INTERNAL');
        }
      }
      return result;
    } catch (e) {
      deps.log.error('ipc', 'handler threw', { channel, error: e instanceof Error ? e.message : String(e) });
      return { ok: false, error: appError('E_INTERNAL') };
    } finally {
      inFlight.set(sender.windowId, (inFlight.get(sender.windowId) ?? 1) - 1);
    }
  }

  /** One-way messages: failures are dropped, never answered. */
  function send(channel: string, frame: F, payload: unknown): void {
    const c = check(channel, frame, payload, 'send');
    if ('error' in c) {
      if (c.error.ok === false && c.error.error.code !== 'E_SENDER') deps.log.warn('ipc', 'message refused', { channel, code: c.error.error.code });
      return;
    }
    const { sender, input } = c;
    if (!rate.hit(`${sender.windowId}:${channel}`, IPC_LIMITS.logPerSecondPerWindow, now())) {
      const n = (droppedLogs.get(sender.windowId) ?? 0) + 1;
      droppedLogs.set(sender.windowId, n);
      if (n === 1) deps.log.warn('ipc', 'renderer messages dropped by the rate limit', { channel });
      return;
    }
    droppedLogs.delete(sender.windowId);
    deps.sendHandlers[channel as ChannelName]?.(input, sender);
  }

  return { invoke, send };
}
export type Router<F> = ReturnType<typeof createRouter<F>>;
