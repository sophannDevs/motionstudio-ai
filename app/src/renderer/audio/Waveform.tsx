// A waveform drawing of part of an audio asset (AUDIO-01, ASSET-02). Peaks come from the audio engine once the
// asset is decoded; until then, or without a canvas (jsdom), nothing is drawn and the box keeps its colour.
import { useEffect, useReducer, useRef } from 'react';
import { audioEngine } from './engine';

/** Re-renders the caller whenever a decode finishes or a preview starts or stops. */
export function useAudioEngine(): void {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => audioEngine.onChange(bump), []);
}

export function Waveform({ assetId, from = 0, to, className }: { assetId: string; from?: number; to?: number; className?: string }) {
  useAudioEngine();
  const canvas = useRef<HTMLCanvasElement>(null);
  const buffer = audioEngine.buffer(assetId);
  useEffect(() => {
    const el = canvas.current;
    const p = audioEngine.peaksOf(assetId);
    if (!el || !p || !buffer) return;
    const ctx = el.getContext?.('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(el.clientWidth * dpr));
    const h = Math.max(1, Math.round(el.clientHeight * dpr));
    el.width = w;
    el.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(el).color;
    const pairs = p.length / 2;
    const perSecond = pairs / buffer.duration;
    const end = Math.min(to ?? buffer.duration, buffer.duration);
    const span = Math.max(1e-6, end - from);
    const mid = h / 2;
    for (let px = 0; px < w; px++) {
      const a = Math.floor((from + (px / w) * span) * perSecond);
      const b = Math.max(a + 1, Math.floor((from + ((px + 1) / w) * span) * perSecond));
      let lo = 0;
      let hi = 0;
      for (let i = a; i < b && i < pairs; i++) {
        lo = Math.min(lo, p[i * 2]!);
        hi = Math.max(hi, p[i * 2 + 1]!);
      }
      const top = mid - hi * mid;
      ctx.fillRect(px, top, 1, Math.max(1, mid - lo * mid - top));
    }
  });
  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
