// The shape of window.msApi (IPC_SPEC §3): one function per channel, no generic invoke (SR-09).
import type { AppInfo, LinkId, LogWriteRequest } from './app';
import type { Result } from './errors';

export interface MsApi {
  readonly app: { readonly info: () => Promise<Result<AppInfo>> };
  readonly shell: { readonly openExternal: (req: { linkId: LinkId }) => Promise<Result<null>> };
  readonly log: { readonly write: (req: LogWriteRequest) => void };
}
