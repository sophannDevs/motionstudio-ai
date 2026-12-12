// Channel names only, with no zod, so the sandboxed preload stays small (IPC_SPEC §3).
export const CH = {
  appInfo: 'app:info', // IPC-01
  shellOpenExternal: 'shell:openExternal', // IPC-04
  logWrite: 'log:write', // IPC-60 (send, one-way)
} as const;
export type ChannelName = (typeof CH)[keyof typeof CH];
