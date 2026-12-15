// Changes when text faces finish loading (stage/fonts.ts). The editor and Preview put it in the memo of their
// evaluator context, so a text first measured in a fallback font is measured again once its faces are in.
import { useSyncExternalStore } from 'react';
import { fontsVersion, onFontsLoaded } from '../../stage/fonts';

export const useFontsVersion = (): number => useSyncExternalStore(onFontsLoaded, fontsVersion);
