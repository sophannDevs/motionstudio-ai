// Builds and validates the app configuration at startup (DEV-040).
import { AppConfigSchema, type AppConfig } from '../shared/schema';

export interface ConfigInputs {
  appVersion: string;
  isPackaged: boolean;
  rendererUrl: string | undefined;
  platform: string;
  env: Record<string, string | undefined>;
}

export function buildConfig(i: ConfigInputs): { ok: true; config: AppConfig } | { ok: false; problems: string[] } {
  const mode = !i.isPackaged && i.rendererUrl ? 'development' : 'production';
  const candidate = {
    appName: 'MotionStudio AI',
    appVersion: i.appVersion,
    mode,
    platform: i.platform,
    logLevel: i.env['MS_LOG_LEVEL'] ?? (mode === 'development' ? 'debug' : 'info'),
    log: { maxBytes: 1024 * 1024, keep: 3 },
  };
  const parsed = AppConfigSchema.safeParse(candidate);
  if (parsed.success) return { ok: true, config: parsed.data };
  return { ok: false, problems: parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`) };
}

/** Development only, and only a loopback http origin (security review F1). */
export function loopbackDevUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) ? raw : undefined;
  } catch {
    return undefined;
  }
}
