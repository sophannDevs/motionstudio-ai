// The single channel table (IPC_SPEC §4): every channel has a schema, a danger level and a window list.
import { z } from 'zod';
import { AppInfoSchema, LogWriteRequestSchema, OpenExternalRequestSchema } from './app';
import { CH, type ChannelName } from './channelNames';

export type DangerLevel = 'D0' | 'D1' | 'D2' | 'D3';
export type WindowRole = 'editor' | 'export';

interface ChannelBase<Req extends z.ZodType> {
  id: `IPC-${string}`;
  level: DangerLevel;
  windows: readonly WindowRole[];
  request: Req;
  /** Serialized size cap in bytes (IPC_SPEC §10). */
  maxBytes: number;
}
export interface InvokeChannel<Req extends z.ZodType = z.ZodType, Res extends z.ZodType = z.ZodType> extends ChannelBase<Req> {
  kind: 'invoke';
  response: Res;
}
export interface SendChannel<Req extends z.ZodType = z.ZodType> extends ChannelBase<Req> {
  kind: 'send';
}
export type ChannelDef = InvokeChannel | SendChannel;

const ONE_MB = 1024 * 1024;

export const CHANNELS = {
  [CH.appInfo]: {
    id: 'IPC-01',
    kind: 'invoke',
    level: 'D0',
    windows: ['editor', 'export'],
    request: z.undefined(),
    response: AppInfoSchema,
    maxBytes: ONE_MB,
  },
  [CH.shellOpenExternal]: {
    id: 'IPC-04',
    kind: 'invoke',
    level: 'D3',
    windows: ['editor'],
    request: OpenExternalRequestSchema,
    response: z.null(),
    maxBytes: ONE_MB,
  },
  [CH.logWrite]: {
    id: 'IPC-60',
    kind: 'send',
    level: 'D1',
    windows: ['editor', 'export'],
    request: LogWriteRequestSchema,
    maxBytes: 4096,
  },
} as const satisfies Record<ChannelName, ChannelDef>;

export type Channels = typeof CHANNELS;
export type InvokeName = { [K in ChannelName]: Channels[K]['kind'] extends 'invoke' ? K : never }[ChannelName];
export type RequestOf<K extends ChannelName> = z.infer<Channels[K]['request']>;
export type ResponseOf<K extends InvokeName> = Channels[K] extends InvokeChannel<z.ZodType, infer R> ? z.infer<R> : never;

/** Limits proposed in IPC_SPEC §10 (to be confirmed by measurement). */
export const IPC_LIMITS = {
  d1PerSecondPerChannel: 20,
  logPerSecondPerWindow: 50,
  inFlightPerWindow: 64,
} as const;
