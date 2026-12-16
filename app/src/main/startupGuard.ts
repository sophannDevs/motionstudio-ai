// The first module index.ts imports, so that a refused switch ends a packaged build before any other module
// sets anything up (SECURITY.md §14 item 8; security review F3, DEV-150). index.ts also skips its startup
// when `refusedAtStartup` is set, in case anything runs before the exit takes effect.
import { app } from 'electron';
import { isPackagedBuild } from './packaged';
import { REFUSED_SWITCHES, refusedSwitch } from './switches';

export const refusedAtStartup = refusedSwitch({ packaged: isPackagedBuild(), hasSwitch: (s) => app.commandLine.hasSwitch(s) });

if (refusedAtStartup) {
  for (const s of REFUSED_SWITCHES) app.commandLine.removeSwitch(s);
  process.stderr.write(`MotionStudio AI: the --${refusedAtStartup} switch is not allowed in this build\n`);
  app.exit(1);
}
