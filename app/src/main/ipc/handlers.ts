// Handlers for the M0 channels. Each receives validated input (IPC_SPEC §4 step 4).
import { CH, IPC_CONTRACT_VERSION, PlatformSchema, fail, ok, type LogWriteRequest, type OpenExternalRequest } from '../../shared/schema';
import { resolveLink } from '../links';
import type { Handler, SendHandler } from './router';
import type { Logger } from '../log';

export interface HandlerDeps {
  appVersion: string;
  versions: { electron: string; chrome: string; node: string };
  platform: string;
  openExternal: (url: string) => Promise<void>;
  log: Logger;
}

export function createHandlers(d: HandlerDeps) {
  const invoke: Record<string, Handler> = {
    [CH.appInfo]: () => {
      const platform = PlatformSchema.safeParse(d.platform);
      if (!platform.success) return fail('E_INTERNAL');
      return ok({
        appVersion: d.appVersion,
        contractVersion: IPC_CONTRACT_VERSION,
        platform: platform.data,
        electron: d.versions.electron,
        chrome: d.versions.chrome,
        node: d.versions.node,
      });
    },
    [CH.shellOpenExternal]: async (input) => {
      const url = resolveLink((input as OpenExternalRequest).linkId);
      if (!url) return fail('E_DENIED');
      await d.openExternal(url);
      return ok(null);
    },
  };
  const send: Record<string, SendHandler> = {
    [CH.logWrite]: (input, sender) => {
      const m = input as LogWriteRequest;
      d.log[m.level](`renderer.${m.scope}`, m.message, { window: sender.role });
    },
  };
  return { invoke, send };
}
