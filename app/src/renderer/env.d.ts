import type { MsApi } from '../shared/schema/api';

declare global {
  interface Window {
    readonly msApi: MsApi;
  }
}
