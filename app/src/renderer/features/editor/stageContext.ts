// The evaluator context for the editor and the stage factory. Text is measured with Canvas 2D, the same
// shaping the renderer's text uses (TECH_STACK §4); tests swap the factory because jsdom has no WebGL.
import type { EvalContext, TextContent } from '../../../shared/evaluator';
import type { ImageUrl, StageRenderer } from '../../stage/StageRenderer';

let measure: CanvasRenderingContext2D | null | undefined;

export function measureText(t: TextContent): { width: number; height: number } {
  if (measure === undefined) {
    try {
      measure = typeof document !== 'undefined' && typeof navigator !== 'undefined' && !/jsdom/.test(navigator.userAgent) ? document.createElement('canvas').getContext('2d') : null;
    } catch {
      measure = null;
    }
  }
  const lines = t.value.split('\n');
  if (!measure) return { width: Math.max(...lines.map((l) => l.length)) * t.fontSize * 0.6, height: lines.length * t.fontSize * 1.2 };
  measure.font = `${t.fontSize}px "${t.fontFamily}"`;
  return { width: Math.max(...lines.map((l) => measure!.measureText(l).width)), height: lines.length * t.fontSize * 1.2 };
}

export function editorContext(missing: ReadonlySet<string>): EvalContext {
  return { purpose: 'editor', textMetrics: measureText, missing };
}

export type StageFactory = (imageUrl: ImageUrl) => Promise<StageRenderer>;

let factory: StageFactory = async (imageUrl) => (await import('../../stage/pixiStage')).createPixiStage(imageUrl);

export const stageFactory = (): StageFactory => factory;
/** For tests only. */
export function setStageFactory(f: StageFactory): void {
  factory = f;
}
