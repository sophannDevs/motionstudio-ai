// The stage renderer interface (ANIMATION_ENGINE §6, ARC-13). Editor, preview and export draw through it,
// so the implementation (PixiJS 8 on WebGL, owner decision 2026-12-13, M2_PLAN) can change without callers.
import type { DisplayList, TextContent } from '../../shared/evaluator';

export type Quality = 1 | 0.5 | 0.25;

export interface StageOptions {
  width: number;
  height: number;
  quality: Quality;
}

/** Where a texture's pixels come from: the media scheme for this project session. */
export type ImageUrl = (assetId: string) => string;

export interface StageRenderer {
  init(target: HTMLCanvasElement, opts: StageOptions): Promise<void>;
  /** Draws one frame. Textures that are still loading draw on a later frame (see onTexture). */
  render(list: DisplayList): void;
  resize(opts: StageOptions): void;
  /** Called after a texture finishes loading or fails, so the caller can draw again. */
  onTexture(handler: () => void): () => void;
  onContextLost(handler: () => void): () => void;
  /** Called after the GPU context comes back and the last frame was drawn again with reloaded textures. */
  onContextRestored(handler: () => void): () => void;
  /**
   * Loads these textures and resolves once each has loaded or failed, with the IDs that failed. Export waits
   * for it before the first frame, so no frame is captured with a loading placeholder (EXPORT_ENGINE §3).
   */
  preload?(assetIds: readonly string[]): Promise<string[]>;
  /**
   * Loads the font faces these texts need and resolves with the texts whose faces failed. Export waits for it,
   * so no frame shows text in a fallback font (DEV-082; see fonts.ts).
   */
  preloadText?(texts: readonly TextContent[]): Promise<TextContent[]>;
  /**
   * The frame just drawn as RGBA rows, bottom row first (WebGL order). Call right after render(). Null when the GPU
   * context is lost, because the rows would be blank.
   */
  readPixels?(): { width: number; height: number; pixels: Uint8Array } | null;
  /** Forgets cached textures, for example after Relink or Replace changed an asset's file. */
  invalidate(assetIds?: readonly string[]): void;
  dispose(): void;
}

/** The highest quality that is not sharper than the screen needs. */
export function qualityFor(displayScale: number): Quality {
  if (displayScale > 0.5) return 1;
  if (displayScale > 0.25) return 0.5;
  return 0.25;
}
