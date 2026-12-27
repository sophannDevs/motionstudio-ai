// Export rules shared by the dialog and main (EXPORT_ENGINE §1, §2, §6; EXPORT-03, EXPORT-05). Pure functions:
// the built-in presets, which of them fit the project, the range to export, the output file name, and the
// pre-export check. Main runs the check again before it starts a job, so the renderer cannot skip it.
import { href, parseRoute } from '../nav/routes';
import { TIMEBASE, type ProjectDocument } from '../schema';
import { projectDuration } from '../time';
import { audibleTracks } from '../audio';
import { sceneStarts } from '../evaluator';
import { uncoveredScripts } from '../text';

export interface BuiltinPreset {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
}

/** MP4, H.264 and AAC at 30 fps (EXPORT_ENGINE §1, IS:458): 1080p, and one 2K (1440p) preset (DD-41). */
export const BUILTIN_PRESETS: readonly BuiltinPreset[] = [
  { id: 'youtube', name: 'YouTube 16:9', width: 1920, height: 1080, fps: 30 },
  { id: 'youtube2k', name: 'YouTube 2K 16:9', width: 2560, height: 1440, fps: 30 },
  { id: 'shorts', name: 'YouTube Shorts 9:16', width: 1080, height: 1920, fps: 30 },
  { id: 'tiktok', name: 'TikTok 9:16', width: 1080, height: 1920, fps: 30 },
  { id: 'facebook', name: 'Facebook 16:9', width: 1920, height: 1080, fps: 30 },
  { id: 'reels', name: 'Instagram Reels 9:16', width: 1080, height: 1920, fps: 30 },
  { id: 'feed', name: 'Instagram Feed 4:5', width: 1080, height: 1350, fps: 30 },
];

export const REFRAME_REASON = 'Needs reframing, available in a later version';

/** A preset whose aspect differs from the project's needs reframing (Could), so it is disabled (DD-19). */
export function presetFits(p: Pick<BuiltinPreset, 'width' | 'height'>, settings: ProjectDocument['settings']): boolean {
  return Math.abs(p.width / p.height - settings.width / settings.height) <= 0.01 * (settings.width / settings.height);
}

export const QUALITIES = ['draft', 'standard', 'high'] as const;
export type ExportQuality = (typeof QUALITIES)[number];
/** Video bitrate at 1080p30 by quality, scaled by pixels per second [A]; tuned by TE-07. */
const MBPS_1080P30: Record<ExportQuality, number> = { draft: 4, standard: 8, high: 14 };
export function videoKbps(quality: ExportQuality, width: number, height: number, fps: number): number {
  const scale = (width * height * fps) / (1920 * 1080 * 30);
  return Math.max(500, Math.round(MBPS_1080P30[quality] * 1000 * scale));
}
export const AUDIO_KBPS = 192;

/** Largest output size for a length, from the preset's bitrates (EXPORT-02 AC3). The encoder averages less on simple pictures, so the file is often much smaller. */
export function estimateBytes(kbpsVideo: number, seconds: number): number {
  return Math.round(((kbpsVideo + AUDIO_KBPS) * 1000 * seconds) / 8);
}

/** Pixels per second the first estimate assumes before this machine has finished an export [A], seeded from one measured 1080p30 export on a MacBook (115 Mpx/s, 2026-12-18); later estimates use history. */
export const SEED_PIXELS_PER_SECOND = 100_000_000;
/** Time to export `frames` frames of a size at a measured or seeded rate in pixels per second. */
export function estimateMs(width: number, height: number, frames: number, pixelsPerSecond: number): number {
  return Math.round(((width * height * frames) / Math.max(1, pixelsPerSecond)) * 1000);
}

/** Memory one export needs [A]: a few frames in flight (RGBA, in both processes) plus the encoder's own use. */
export const EXPORT_BASE_BYTES = 512 * 1024 * 1024;
export function exportMemoryBytes(width: number, height: number): number {
  return EXPORT_BASE_BYTES + width * height * 4 * 8;
}

export type RangeChoice = { kind: 'project' } | { kind: 'scene'; sceneId: string } | { kind: 'inout' };
export type ResolvedRange = { start: number; end: number; note?: string } | { problem: string };

/** The ticks to export for a choice (EXPORT-03). A range that reaches outside the project is cut, with a note. */
export function resolveRange(doc: ProjectDocument, choice: RangeChoice): ResolvedRange {
  const total = projectDuration(doc);
  if (choice.kind === 'project') return total > 0 ? { start: 0, end: total } : { problem: 'The project is empty.' };
  if (choice.kind === 'scene') {
    const s = sceneStarts(doc).find((x) => x.id === choice.sceneId);
    return s ? { start: s.start, end: s.start + s.duration } : { problem: 'That scene no longer exists.' };
  }
  if (!doc.range) return { problem: 'No in/out range is set. Set in (I) and out (O) on the timeline, or export the whole project.' };
  const start = Math.max(0, Math.min(doc.range.in, total));
  const end = Math.max(0, Math.min(doc.range.out, total));
  if (end <= start) return { problem: 'The in/out range is empty.' };
  return start !== doc.range.in || end !== doc.range.out ? { start, end, note: 'The range was cut to the end of the project.' } : { start, end };
}

/** Frames in [start, end) at fps: every frame that starts inside the range. */
export const frameCount = (start: number, end: number, fps: number): number => Math.max(0, Math.ceil(((end - start) * fps) / TIMEBASE - 1e-9));

const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
/** The output name (EXPORT_ENGINE §6, IS:472): `\ / : * ? " < > |` and control characters become `_`. */
export function outputName(raw: string): { name: string } | { problem: string } {
  const base = raw
    .trim()
    .replace(/\.mp4$/i, '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/, '');
  if (base === '') return { problem: 'Enter a file name.' };
  if (RESERVED.test(base)) return { problem: `“${base}” is a name Windows reserves. Choose another name.` };
  if (base.length > 200) return { problem: 'The file name is too long (at most 200 characters).' };
  return { name: `${base}.mp4` };
}

export interface PreflightProblem {
  kind: 'blocker' | 'warning';
  code: 'missingMedia' | 'placeholder' | 'emptyRange' | 'badName' | 'noEncoder' | 'rangeCut' | 'preset' | 'font';
  message: string;
  fix?: { label: string; route: string };
}

/** Assets the range uses: visible content of clips that overlap it, and audible audio clips that overlap it. */
export function usedAssets(doc: ProjectDocument, start: number, end: number): Set<string> {
  const used = new Set<string>();
  const overlaps = (s: number, d: number) => s < end && s + d > start;
  for (const c of Object.values(doc.entities.clips)) {
    if (!overlaps(c.start, c.duration)) continue;
    const layer = doc.entities.layers[c.layerId];
    if (!layer || !layer.visible) continue;
    const id = c.assetId ?? layer.assetId;
    if (id) used.add(id);
    // A character draws its image, or every part and swap variant it may show (DEV-032).
    const ch = layer.characterId !== undefined ? doc.entities.characters[layer.characterId] : undefined;
    if (ch?.imageAssetId) used.add(ch.imageAssetId);
    if (ch?.rig) {
      for (const p of Object.values(ch.rig.parts)) if (p.assetId) used.add(p.assetId);
      for (const set of Object.values(ch.rig.swapSets)) for (const v of set.variants) used.add(v.assetId);
    }
  }
  const heard = audibleTracks(doc);
  for (const c of Object.values(doc.entities.audioClips)) if (heard.has(c.audioTrackId) && overlaps(c.start, c.duration)) used.add(c.source.assetId);
  return used;
}

/** Visible text layers with a clip that overlaps the range. */
function textLayersIn(doc: ProjectDocument, start: number, end: number) {
  const ids = new Set(Object.values(doc.entities.clips).filter((c) => c.start < end && c.start + c.duration > start).map((c) => c.layerId));
  return Object.values(doc.entities.layers).filter((l) => l.kind === 'text' && l.text && l.visible && ids.has(l.id));
}

/** The pre-export check (EXPORT-05; EXPORT_ENGINE §2). Blockers stop the export; warnings only inform. */
/** The Library with the missing asset selected (REQ-05 AC3, SYS-02 AC2), or the Library when its ID cannot be linked. */
function relinkRoute(assetId: string | undefined): string {
  const to = assetId ? href({ to: 'library', asset: assetId }) : null;
  return to && parseRoute(to) ? to : href({ to: 'library' });
}

export function preflight(doc: ProjectDocument, input: { range: ResolvedRange; fileName: string; missing: ReadonlySet<string>; encoder: boolean }): PreflightProblem[] {
  const out: PreflightProblem[] = [];
  if ('problem' in input.range) out.push({ kind: 'blocker', code: 'emptyRange', message: input.range.problem });
  else {
    if (input.range.note) out.push({ kind: 'warning', code: 'rangeCut', message: input.range.note });
    for (const id of usedAssets(doc, input.range.start, input.range.end)) {
      const a = doc.entities.assets[id];
      if (!a || input.missing.has(id)) out.push({ kind: 'blocker', code: 'missingMedia', message: `A used file is missing: ${a?.name ?? 'an asset that was deleted'}.`, fix: { label: 'Relink media', route: relinkRoute(a ? id : undefined) } });
      else if (a.placeholder) out.push({ kind: 'warning', code: 'placeholder', message: `${a.name} is a placeholder and exports as one.` });
    }
    // Letters a text layer's font does not cover are drawn with a font of this computer, which may differ on
    // another one (ANIMATION_ENGINE §7; SYS-06).
    for (const layer of textLayersIn(doc, input.range.start, input.range.end))
      for (const s of uncoveredScripts(layer.text!.value, layer.text!.fontFamily))
        out.push({ kind: 'warning', code: 'font', message: `“${layer.name}” has ${s.script} letters in ${layer.text!.fontFamily}, which does not include them. Choose ${s.font} in Properties to export them with the bundled font.` });
  }
  const name = outputName(input.fileName);
  if ('problem' in name) out.push({ kind: 'blocker', code: 'badName', message: name.problem });
  if (!input.encoder)
    out.push({
      kind: 'blocker',
      code: 'noEncoder',
      message: 'No H.264 encoder is available. Exporting needs FFmpeg, which was not found on this computer.',
    });
  return out;
}
