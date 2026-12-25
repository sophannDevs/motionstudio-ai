// The still picture on a template's card (PROJ-07, DEV-231): the middle of its first scene, drawn by the same renderer
// as the editor and the export. A template can do without one, so nothing here ever stops a save. Held in one object so
// that component tests, which have no WebGL, can replace it.
import { evaluate } from '../../../shared/evaluator';
import type { ProjectDocument } from '../../../shared/schema';
import { frameToTick, tickToFrame } from '../../../shared/time';
import type { StageRenderer } from '../../stage/StageRenderer';
import { mediaUrl } from '../characters/parts';
import { pngText } from '../characters/cutout/cutImages';
import { editorContext, stageFactory } from '../editor/stageContext';

/** The longest side [A]; main takes up to 1,024. */
const SIDE = 512;
/** The save does not wait longer for the picture [A]. */
const WAIT_MS = 10_000;

async function draw(doc: ProjectDocument, session: string): Promise<string> {
  const { width, height, fps } = doc.settings;
  const k = Math.min(1, SIDE / Math.max(width, height));
  const source = document.createElement('canvas');
  let stage: StageRenderer | null = null;
  try {
    stage = await stageFactory()((id) => mediaUrl(session, id));
    await stage.init(source, { width, height, quality: k > 0.5 ? 1 : k > 0.25 ? 0.5 : 0.25 });
    await stage.preload?.(Object.values(doc.entities.assets).flatMap((a) => (a.kind === 'image' ? [a.id] : [])));
    await stage.preloadText?.(Object.values(doc.entities.layers).flatMap((l) => l.text ?? []));
    const middle = frameToTick(tickToFrame(doc.entities.scenes[doc.order.scenes[0]!]!.duration / 2, fps), fps);
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(width * k));
    small.height = Math.max(1, Math.round(height * k));
    const g = small.getContext('2d');
    if (!g) throw new Error('No canvas.');
    g.imageSmoothingQuality = 'high';
    stage.render(evaluate(doc, middle, { ...editorContext(new Set()), purpose: 'export' }));
    // At once, because the drawing is only sure to be there until this task ends.
    g.drawImage(source, 0, 0, small.width, small.height);
    return await pngText(small);
  } finally {
    stage?.dispose();
  }
}

export const templatePicture = {
  /** A PNG as base64 text; null when it cannot be drawn. */
  draw: (doc: ProjectDocument, session: string): Promise<string | null> =>
    Promise.race([draw(doc, session).catch(() => null), new Promise<null>((ok) => setTimeout(ok, WAIT_MS, null))]),
};
