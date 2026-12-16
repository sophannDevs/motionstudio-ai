// Font readiness for text (DEV-082; src/renderer/stage/fonts.ts), with a fake FontFaceSet: a text is ready only
// when load() has loaded every face it returned; failures are remembered; one load runs per font and set of
// characters; callers are told when a load finishes. Real faces and pixels are checked in e2e/text.e2e.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Face = { status: FontFaceLoadStatus };
let load: ReturnType<typeof vi.fn<(font: string, text: string) => Promise<Face[]>>>;

async function fresh() {
  vi.resetModules();
  return import('../../src/renderer/stage/fonts');
}

beforeEach(() => {
  load = vi.fn<(font: string, text: string) => Promise<Face[]>>();
  Object.defineProperty(document, 'fonts', { value: { load }, configurable: true });
});
afterEach(() => {
  delete (document as unknown as { fonts?: unknown }).fonts;
});

const KM = { value: 'សួស្តី', fontFamily: 'Noto Sans Khmer' as const, fontSize: 56 };

describe('font readiness (DEV-082)', () => {
  it('a text is ready once every face load() returned has loaded; callers are told', async () => {
    const f = await fresh();
    load.mockResolvedValue([{ status: 'loaded' }, { status: 'loaded' }]);
    const told = vi.fn();
    const off = f.onFontsLoaded(told);
    expect(f.fontsReady(KM)).toBe(false);
    const v = f.fontsVersion();
    await expect(f.loadFonts(KM)).resolves.toBe(true);
    expect(f.fontsReady(KM)).toBe(true);
    expect(f.fontsFailed(KM)).toBe(false);
    expect(f.fontsVersion()).toBe(v + 1);
    expect(told).toHaveBeenCalledTimes(1);
    // The font string, and the text's characters with PixiJS's height sample, so those faces load too.
    const [font, text] = load.mock.calls[0]!;
    expect(font).toBe('56px "Noto Sans Khmer"');
    expect(text.endsWith('|ÉqÅM')).toBe(true);
    for (const ch of KM.value) expect(text).toContain(ch);
    off();
  });

  it('a face that failed, or a load that throws, marks the text failed; it is not loaded again', async () => {
    const f = await fresh();
    load.mockResolvedValueOnce([{ status: 'loaded' }, { status: 'error' }]);
    await expect(f.loadFonts(KM)).resolves.toBe(false);
    expect(f.fontsReady(KM)).toBe(false);
    expect(f.fontsFailed(KM)).toBe(true);
    await expect(f.loadFonts(KM)).resolves.toBe(false);
    expect(load).toHaveBeenCalledTimes(1);

    const ko = { value: '안녕', fontFamily: 'Noto Sans KR' as const, fontSize: 56 };
    load.mockRejectedValueOnce(new Error('network'));
    await expect(f.loadFonts(ko)).resolves.toBe(false);
    expect(f.fontsFailed(ko)).toBe(true);
  });

  it('one load runs at a time per font and set of characters; the order of the characters does not matter', async () => {
    const f = await fresh();
    let finish!: (faces: Face[]) => void;
    load.mockReturnValue(new Promise<Face[]>((r) => (finish = r)));
    const a = f.loadFonts({ value: 'abc', fontFamily: 'Inter', fontSize: 20 });
    const b = f.loadFonts({ value: 'cab', fontFamily: 'Inter', fontSize: 20 });
    finish([{ status: 'loaded' }]);
    await expect(Promise.all([a, b])).resolves.toEqual([true, true]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(f.fontsReady({ value: 'bca', fontFamily: 'Inter', fontSize: 20 })).toBe(true);
    // Another size or family is another font.
    expect(f.fontsReady({ value: 'abc', fontFamily: 'Inter', fontSize: 21 })).toBe(false);
  });

  it('with no font set (as in jsdom), everything is ready and nothing loads', async () => {
    delete (document as unknown as { fonts?: unknown }).fonts;
    const f = await fresh();
    expect(f.fontsReady(KM)).toBe(true);
    await expect(f.loadFonts(KM)).resolves.toBe(true);
    expect(load).not.toHaveBeenCalled();
  });
});
