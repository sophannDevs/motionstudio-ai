// SYS-06 AC3, the runtime half (DEV-161): the editor's context uses the one measure, and the editor and export
// contexts give the same text boxes and display list. jsdom has no canvas, so the measure takes its fallback path:
// this shows one function and one result, not real font metrics. The source wiring is app/test/unit/textMeasure.test.ts.
import { describe, expect, it } from 'vitest';
import { editorContext } from '../../src/renderer/features/editor/stageContext';
import { measureText } from '../../src/renderer/stage/textMetrics';
import { evaluate } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type ProjectDocument } from '../../src/shared/schema';

function doc(): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-17T10:00:00.000Z', appVersion: '0.1.0' });
  const fonts = [['latin', 'Inter', 'Hello\nworld'], ['khmer', 'Noto Sans Khmer', 'សួស្តី'], ['korean', 'Noto Sans KR', '안녕하세요']] as const;
  for (const [id, fontFamily, value] of fonts) {
    d.entities.layers[id] = { id, name: id, kind: 'text', visible: true, locked: false, text: { value, fontFamily, fontSize: 48, color: '#FFFFFF', align: 'left' }, base: { x: 400, y: 300 }, anim: {}, blendMode: 'normal' };
    d.entities.clips[`c${id}`] = { id: `c${id}`, layerId: id, start: 0, duration: TIMEBASE };
    d.order.visualRoot.push(id);
  }
  return d;
}

describe('one text measure (SYS-06 AC3)', () => {
  it('the editor context measures with stage/textMetrics measureText', () => {
    expect(editorContext(new Set()).textMetrics).toBe(measureText);
  });

  it('the editor and export contexts give the same text boxes and display list', () => {
    const d = doc();
    const editor = evaluate(d, 0, editorContext(new Set()));
    const exported = evaluate(d, 0, { purpose: 'export', textMetrics: measureText, missing: new Set() });
    const texts = editor.items.flatMap((i) => (i.content.kind === 'text' ? [i.content] : []));
    expect(texts.map((t) => t.text.fontFamily).sort()).toEqual(['Inter', 'Noto Sans KR', 'Noto Sans Khmer']);
    for (const t of texts) {
      expect(t.box.width).toBeGreaterThan(0);
      expect(t.box).toEqual(measureText(t.text));
    }
    expect(exported).toEqual(editor);
  });
});
