// Whether this window runs on macOS, read once from the browser. Used only to choose Cmd or Ctrl for `Mod`
// (DEV-034, INTERACTION_SPEC §9.1); the shell's own platform value comes from the app info and is not needed here.
export const IS_MAC = typeof navigator !== 'undefined' && /^Mac/i.test(navigator.platform);
