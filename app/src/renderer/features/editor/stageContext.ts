// The evaluator context for the editor and the stage factory. Text is measured by the stage's text-metrics module,
// the same rules the renderer's text uses (ARC-32); tests swap the factory because jsdom has no WebGL.
import type { EvalContext } from '../../../shared/evaluator';
import { measureText } from '../../stage/textMetrics';
import type { ImageUrl, StageRenderer } from '../../stage/StageRenderer';

export { measureText };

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
