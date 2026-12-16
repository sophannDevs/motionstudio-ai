// Types for make-fixture-pack.mjs, for the tests that import it.

/** The folder the pack is written to: app/e2e/fixtures/pack. */
export const PACK_DIR: string;

/** Cue 1 in Khmer and Korean, and where the lines come from. */
export const TEXT: { readonly source: string; readonly km: string; readonly ko: string };

/** The PNG of an RGBA raster. */
export function encodePng(raster: { w: number; h: number; px: Uint8Array }): Buffer;

/** Every file of the pack, by name. */
export function buildFixturePack(): Map<string, Buffer>;

/** Writes the pack to `dir`, removing files there that are no longer part of it. Returns the file names. */
export function writeFixturePack(dir?: string): string[];
