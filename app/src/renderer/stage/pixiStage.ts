// PixiJS 8 implementation of StageRenderer (DEC-008 candidate, TE-03). WebGL only; no PixiJS events or
// accessibility layer (skipExtensionImports), so the editor owns input and focus. The unsafe-eval module
// replaces PixiJS's generated code, so the CSP keeps 'unsafe-eval' out (SECURITY §3).
import 'pixi.js/unsafe-eval';
import 'pixi.js/advanced-blend-modes';
import { CanvasTextMetrics, Container, Graphics, Matrix, Sprite, Text, Texture, autoDetectRenderer, type Renderer } from 'pixi.js';
import type { DisplayItem, DisplayList, TextContent } from '../../shared/evaluator';
import { fontHeight, fontsFailed, fontsReady, loadFonts, onFontsLoaded } from './fonts';
import type { ImageUrl, StageOptions, StageRenderer } from './StageRenderer';

// Text textures get the height fontHeight gives (the font's own ascent and descent when larger than PixiJS's Latin
// sample), so Khmer stacks are not clipped (DEV-082). The editor's text box uses the same height (textMetrics.ts).
// measureFont is a public static of PixiJS 8.23 but not a documented extension point, and this replaces it for every
// text in the window: a PixiJS upgrade must keep the Khmer export check in e2e/text.e2e.test.ts passing (DEC-046).
const measureLatinSample = CanvasTextMetrics.measureFont.bind(CanvasTextMetrics);
CanvasTextMetrics.measureFont = (font: string) => {
  const h = fontHeight(font);
  return h ? { ascent: h.ascent, descent: h.descent, fontSize: h.ascent + h.descent } : measureLatinSample(font);
};

type Entry = { state: 'loading' } | { state: 'ok'; texture: Texture } | { state: 'failed' };

const MAX_TEXT_PX = 8192;
const MAX_TEXT_AREA = 4096 * 4096;

const toMatrix = (m: readonly number[]) => new Matrix(m[0], m[1], m[2], m[3], m[4], m[5]);

export function createPixiStage(imageUrl: ImageUrl): StageRenderer {
  let renderer: Renderer | null = null;
  let canvas: HTMLCanvasElement | null = null;
  const root = new Container();
  const textures = new Map<string, Entry>();
  const nodes = new Map<string, Container>();
  const textureHandlers = new Set<() => void>();
  const lostHandlers = new Set<() => void>();
  const restoredHandlers = new Set<() => void>();
  let disposed = false;
  let last: DisplayList | null = null;

  const onLost = (e: Event) => {
    e.preventDefault();
    for (const h of lostHandlers) h();
  };
  // Textures are reloaded after a context loss (ARCHITECTURE §9), then the last frame is drawn again.
  const onRestored = () => {
    api.invalidate();
    if (last) api.render(last);
    for (const h of restoredHandlers) h();
  };

  const settled = new Map<string, Promise<void>>();

  // A text waits for its faces (fonts.ts). Once they load, the frame is drawn again, like a texture that finished
  // loading; fonts.ts forgets the heights it measured before. clearMetrics() clears PixiJS's own font cache, used
  // only on the fallback path, not its per-text measurement cache: a text drawn before its faces loaded was not
  // drawn at all (nodeFor), so no text was measured with a fallback font.
  const offFonts = onFontsLoaded(() => {
    if (disposed) return;
    CanvasTextMetrics.clearMetrics();
    for (const h of textureHandlers) h();
  });
  const textState = (t: TextContent): 'ok' | 'wait' => {
    if (fontsReady(t) || fontsFailed(t)) return 'ok';
    void loadFonts(t);
    return 'wait';
  };

  function load(assetId: string): Entry {
    const hit = textures.get(assetId);
    if (hit) return hit;
    const entry: Entry = { state: 'loading' };
    textures.set(assetId, entry);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl(assetId);
    const done = img
      .decode()
      .then(() => {
        if (disposed || textures.get(assetId) !== entry) return;
        textures.set(assetId, { state: 'ok', texture: Texture.from(img) });
      })
      .catch(() => {
        if (!disposed && textures.get(assetId) === entry) textures.set(assetId, { state: 'failed' });
      })
      .finally(() => {
        settled.delete(assetId);
        if (!disposed) for (const h of textureHandlers) h();
      });
    settled.set(assetId, done);
    return entry;
  }

  function placeholder(width: number, height: number, label: string): Container {
    const c = new Container();
    const g = new Graphics();
    g.rect(0, 0, width, height).fill({ color: 0x252a34 }).stroke({ color: 0x8b93a7, width: Math.max(2, Math.min(width, height) / 100) });
    g.moveTo(0, 0).lineTo(width, height).moveTo(width, 0).lineTo(0, height).stroke({ color: 0x5b6273, width: Math.max(1, Math.min(width, height) / 200) });
    c.addChild(g);
    if (label) {
      const t = new Text({ text: label, style: { fontFamily: 'Inter', fontSize: Math.max(12, Math.min(48, height / 8)), fill: 0xd6dae3 } });
      t.anchor.set(0.5);
      t.position.set(width / 2, height / 2);
      c.addChild(t);
    }
    return c;
  }

  /** A cut-out character draws one node per part. */
  const nodeId = (item: DisplayItem) => (item.partId === undefined ? item.layerId : `${item.layerId}#${item.partId}`);

  function nodeFor(item: DisplayItem): Container {
    const c = item.content;
    const id = nodeId(item);
    const textOk = c.kind === 'text' && textState(c.text) === 'ok';
    const key =
      c.kind === 'image'
        ? `${id}|img|${c.assetId}|${textures.get(c.assetId)?.state ?? 'none'}`
        : c.kind === 'text'
          ? `${id}|text|${textOk ? 'ok' : 'wait'}|${JSON.stringify(c.text)}`
          : `${id}|ph|${c.width}x${c.height}|${c.label}`;
    const old = nodes.get(id);
    if (old && old.label === key) return old;
    old?.destroy({ children: true });
    let node: Container;
    if (c.kind === 'image') {
      const e = load(c.assetId);
      if (e.state === 'ok') {
        const s = new Sprite(e.texture);
        s.scale.set(c.width / e.texture.width, c.height / e.texture.height);
        node = new Container();
        node.addChild(s);
      } else node = placeholder(c.width, c.height, e.state === 'failed' ? 'Image could not be loaded' : '');
    } else if (c.kind === 'text' && (c.box.width > MAX_TEXT_PX || c.box.height > MAX_TEXT_PX || c.box.width * c.box.height > MAX_TEXT_AREA)) {
      // A text texture this large could exhaust GPU memory (security review M2-S1).
      node = placeholder(Math.min(c.box.width, MAX_TEXT_PX), Math.min(c.box.height, MAX_TEXT_PX), 'Text too large to draw');
    } else if (c.kind === 'text') {
      node = new Container();
      // Nothing is drawn until the faces have loaded, so no frame shows the text in a fallback font.
      if (textOk)
        node.addChild(
          new Text({ text: c.text.value, style: { fontFamily: c.text.fontFamily, fontSize: c.text.fontSize, fill: c.text.color, align: c.text.align } }),
        );
    } else node = placeholder(c.width, c.height, c.label);
    node.label = key;
    nodes.set(id, node);
    return node;
  }

  const api: StageRenderer = {
    async init(target, opts) {
      canvas = target;
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      renderer = await autoDetectRenderer({
        canvas: target,
        width: opts.width,
        height: opts.height,
        resolution: opts.quality,
        preference: 'webgl',
        antialias: true,
        autoDensity: false,
        skipExtensionImports: true,
        backgroundAlpha: 1,
      });
    },

    render(list) {
      last = list;
      if (!renderer) return;
      root.removeChildren();
      const seen = new Set<string>();
      for (const item of list.items) {
        const node = nodeFor(item);
        node.setFromMatrix(toMatrix(item.world));
        node.alpha = item.opacity;
        node.blendMode = item.blendMode === 'overlay' ? 'overlay' : item.blendMode;
        root.addChild(node);
        seen.add(nodeId(item));
      }
      for (const [id, node] of nodes)
        if (!seen.has(id)) {
          node.destroy({ children: true });
          nodes.delete(id);
        }
      const view = new Container();
      view.setFromMatrix(toMatrix(list.view));
      view.addChild(root);
      renderer.background.color = list.background;
      renderer.render({ container: view, clear: true });
      view.removeChild(root);
      view.destroy();
    },

    resize(opts) {
      renderer?.resize(opts.width, opts.height, opts.quality);
    },

    async preload(assetIds) {
      for (const id of assetIds) load(id);
      await Promise.all(assetIds.map((id) => settled.get(id)));
      return assetIds.filter((id) => textures.get(id)?.state !== 'ok');
    },

    async preloadText(texts) {
      const ok = await Promise.all(texts.map((t) => loadFonts(t)));
      CanvasTextMetrics.clearMetrics();
      return texts.filter((_, i) => !ok[i]);
    },

    readPixels() {
      // The drawing buffer is still intact right after render() in the same task, so no preserveDrawingBuffer.
      const gl = (renderer as unknown as { gl?: WebGL2RenderingContext } | null)?.gl;
      if (!gl) throw new Error('The stage has no WebGL context.');
      const width = gl.drawingBufferWidth;
      const height = gl.drawingBufferHeight;
      const pixels = new Uint8Array(width * height * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.isContextLost()) return null;
      return { width, height, pixels };
    },

    onTexture(h) {
      textureHandlers.add(h);
      return () => textureHandlers.delete(h);
    },
    onContextLost(h) {
      lostHandlers.add(h);
      return () => lostHandlers.delete(h);
    },
    onContextRestored(h) {
      restoredHandlers.add(h);
      return () => restoredHandlers.delete(h);
    },

    invalidate(assetIds) {
      const ids = assetIds ?? [...textures.keys()];
      for (const id of ids) {
        const e = textures.get(id);
        if (e?.state === 'ok') e.texture.destroy(true);
        textures.delete(id);
      }
      for (const [layerId, node] of nodes) {
        node.destroy({ children: true });
        nodes.delete(layerId);
      }
    },

    dispose() {
      disposed = true;
      offFonts();
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      for (const node of nodes.values()) node.destroy({ children: true });
      nodes.clear();
      for (const e of textures.values()) if (e.state === 'ok') e.texture.destroy(true);
      textures.clear();
      root.destroy();
      renderer?.destroy();
      renderer = null;
    },
  };
  return api;
}
