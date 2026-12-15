// The hidden export window (EXPORT_ENGINE §3; DEV-049). It renders the frozen job main gives it: first every
// texture and font, then the offline audio mix, which it sends as a WAV, then each frame of the range through
// the same evaluator and stage renderer as the editor, read back as RGBA and sent over the frame port with at
// most IN_FLIGHT frames waiting for main's acknowledgement (back-pressure, DEC-035).
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/noto-sans-khmer/400.css';
import '@fontsource/noto-sans-kr/400.css';
import { encodeWavFloat } from '../shared/audio';
import { usedAssets } from '../shared/export';
import { evaluate } from '../shared/evaluator';
import { TIMEBASE, type ExportJob, type FramePortMessage, type FramePortReply } from '../shared/schema';
import { renderOfflineMix } from './audio/engine';
import { readAssetBytes } from './audio/mediaBytes';
import { createPixiStage } from './stage/pixiStage';
import { measureText } from './stage/textMetrics';

/** Frames sent and not yet acknowledged [A]; TE-11 sets the final value. */
const IN_FLIGHT = 3;

const api = window.msApi!;
const jobId = new URLSearchParams(window.location.search).get('job') ?? '';

function waitForPort(): Promise<MessagePort> {
  return new Promise((resolve) => {
    const on = (e: MessageEvent) => {
      if (e.source !== window || e.origin !== window.location.origin || (e.data as { type?: string })?.type !== 'ms-export-port' || !e.ports[0]) return;
      window.removeEventListener('message', on);
      resolve(e.ports[0]);
    };
    window.addEventListener('message', on);
  });
}

/** Image assets the job draws: the same set the export check looked at, so a passed check cannot fail here. */
function imageAssets(job: ExportJob): string[] {
  return [...usedAssets(job.document, job.start, job.audioEnd)].filter((id) => job.document.entities.assets[id]?.kind === 'image');
}

async function run(): Promise<void> {
  const portP = waitForPort();
  const r = await api.export.window.ready({ jobId });
  if (!r.ok) throw new Error(r.error.message);
  const job = r.value;
  const port = await portP;
  const replies: FramePortReply[] = [];
  let wake: (() => void) | null = null;
  port.onmessage = (e: MessageEvent<FramePortReply>) => {
    replies.push(e.data);
    wake?.();
  };
  port.start();
  const next = async (): Promise<FramePortReply> => {
    while (replies.length === 0) await new Promise<void>((res) => (wake = res));
    const m = replies.shift()!;
    if (m.type === 'stop') throw new Error('stopped');
    return m;
  };
  const send = (m: FramePortMessage) => port.postMessage(m);

  const { width, height } = job.document.settings;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  document.body.append(canvas);
  const stage = createPixiStage((id) => `ms-media://${job.session}/asset/${encodeURIComponent(id)}`);
  await stage.init(canvas, { width, height, quality: 1 });
  // Every texture and font before the first frame (EXPORT_ENGINE §3 step 2).
  const failed = await stage.preload!(imageAssets(job));
  if (failed.length > 0) throw new Error(`${failed.length} image file${failed.length === 1 ? '' : 's'} could not be loaded.`);
  // document.fonts.ready does not load a face nothing has used yet, so each text layer's faces load explicitly.
  const texts = Object.values(job.document.entities.layers).flatMap((l) => (l.kind === 'text' && l.text ? [l.text] : []));
  const fontFailed = await stage.preloadText!(texts);
  if (fontFailed.length > 0) throw new Error(`The font for ${fontFailed.length} text layer${fontFailed.length === 1 ? '' : 's'} could not be loaded.`);
  await document.fonts.ready;

  // The offline mix of exactly the exported length (AUDIO_ENGINE §5).
  const mix = await renderOfflineMix(job.document, job.start, job.audioEnd, (id) => readAssetBytes(job.session, id));
  send({ type: 'audio', bytes: encodeWavFloat([mix.getChannelData(0), mix.getChannelData(1)], mix.sampleRate) });
  if ((await next()).type !== 'audioOk') throw new Error('The encoder did not accept the audio.');

  const ctx = { purpose: 'export' as const, textMetrics: measureText, missing: new Set<string>() };
  let waiting = 0;
  for (let n = 0; n < job.frames; n++) {
    const tick = job.start + Math.round((n * TIMEBASE) / job.fps);
    stage.render(evaluate(job.document, tick, ctx));
    const px = stage.readPixels!();
    send({ type: 'frame', n, width: px.width, height: px.height, pixels: px.pixels.buffer as ArrayBuffer });
    waiting += 1;
    while (waiting >= IN_FLIGHT) {
      await next();
      waiting -= 1;
    }
  }
  while (waiting > 0) {
    await next();
    waiting -= 1;
  }
  send({ type: 'done' });
}

run().catch((e: unknown) => {
  const message = e instanceof Error ? e.message : 'The export window stopped.';
  if (message !== 'stopped') void api.export.window.failed({ jobId, message: message.slice(0, 500) });
});
