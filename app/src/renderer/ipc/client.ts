// Thin renderer client over window.msApi. Callers get a Result and handle both branches (IPC_SPEC §9).
import { IPC_CONTRACT_VERSION, appError, truncateUtf8, type AppInfo, type LinkId, type LogLevel, type Result } from '../../shared/schema';

function api() {
  return typeof window !== 'undefined' ? window.msApi : undefined;
}

export async function getAppInfo(): Promise<Result<AppInfo>> {
  const a = api();
  if (!a) return { ok: false, error: appError('E_UNAVAILABLE', { message: 'The desktop bridge is not available.' }) };
  try {
    return await a.app.info();
  } catch {
    return { ok: false, error: appError('E_INTERNAL') };
  }
}

export async function openLink(linkId: LinkId): Promise<Result<null>> {
  const a = api();
  if (!a) return { ok: false, error: appError('E_UNAVAILABLE') };
  try {
    return await a.shell.openExternal({ linkId });
  } catch {
    return { ok: false, error: appError('E_INTERNAL') };
  }
}

/** Sends a short diagnostic line to main's log. Never pass project text, prompts or dialogue (IPC_SPEC §7.7). */
export function logToMain(level: LogLevel, scope: string, message: string): void {
  try {
    api()?.log.write({ level, scope, message: truncateUtf8(message.replace(/[\u0000-\u001f\u007f]/g, ' ')) });
  } catch {
    // Logging must never throw into the UI.
  }
}

/** IPC_SPEC §12: the renderer refuses to run against a main process with another contract version. */
export function contractMismatch(info: AppInfo): boolean {
  return info.contractVersion !== IPC_CONTRACT_VERSION;
}
