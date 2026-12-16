// Command-line switches a packaged build refuses (SECURITY.md §14 item 8; DEV-150).
// The packaged smoke test (scripts/smoke-packaged.mjs, S6) found that a packaged Electron 45.7.0 build answers
// on --remote-debugging-port even with devTools off, and no fuse covers it. Development and test runs keep the
// switch: Playwright's Electron launch needs it.

/**
 * Chromium switches that would let another process attach a debugger, or weaken the sandbox, web security or
 * the app's network isolation. Only the two remote-debugging switches were seen to work in a packaged build
 * (smoke test S6); whether Electron honours each of the others is NOT VERIFIED, and refusing them costs
 * nothing because the app never needs them (security review F4).
 */
export const REFUSED_SWITCHES = [
  'remote-debugging-port',
  'remote-debugging-pipe',
  'remote-allow-origins',
  'js-flags',
  'renderer-cmd-prefix',
  'gpu-launcher',
  'no-sandbox',
  'disable-web-security',
  'proxy-server',
] as const;

/** The first refused switch present in a packaged build, or undefined. */
export function refusedSwitch(opts: { packaged: boolean; hasSwitch: (name: string) => boolean }): string | undefined {
  if (!opts.packaged) return undefined;
  return REFUSED_SWITCHES.find((s) => opts.hasSwitch(s));
}
