// Local voice generation for one dialogue line (DEV-141, VOICE-06 deviation). No Electron import.
// The text is chunked here (Khmer-safe, never rewritten), the sidecar renders the chunks into one WAV
// inside the project, and the result becomes an audio asset. Engines plug in behind VoiceEngine.
import { rm } from 'node:fs/promises';
import { fail, ok, type Asset, type Result, type VoiceParams, type VoiceStatus } from '../../shared/schema';
import { chunkForTts } from '../../shared/text/khmer';
import type { ProjectService } from '../project/service';
import { SidecarError, type SynthesizeParams, type SynthesizeResult } from '../supervisor/voxcpm';

/** What a TTS engine must offer; VoxcpmSidecar implements it, and tests use a fake. */
export interface VoiceEngine {
  status(): { state: 'stopped' | 'loading' | 'ready' | 'busy'; device?: string; modelVersion?: string; reason?: string };
  load(): Promise<{ device: string; modelVersion: string }>;
  synthesize(p: SynthesizeParams, onProgress: (chunk: number, of: number) => void): Promise<SynthesizeResult>;
  cancel(): void;
  stop(): void;
}

export type Progress = (e: { lineId: string; stage: 'loading' | 'generating' | 'saving'; chunk: number; of: number }) => void;

export interface GenerateInput {
  projectId: string;
  lineId: string;
  text: string;
  params: VoiceParams;
  referenceAssetId?: string | undefined;
}

export class VoiceService {
  constructor(
    private readonly projects: Pick<ProjectService, 'prepareGenerated' | 'adoptGenerated' | 'assetFilePath' | 'ownedBy'>,
    private readonly engine: VoiceEngine | null,
    private readonly unavailableReason: string,
    private readonly log: { info: (s: string, m: string, x?: Record<string, unknown>) => void; warn: (s: string, m: string, x?: Record<string, unknown>) => void },
  ) {}

  status(): VoiceStatus {
    if (!this.engine) return { engine: 'voxcpm2', state: 'unavailable', reason: this.unavailableReason };
    return { engine: 'voxcpm2', ...this.engine.status() };
  }

  async generate(windowId: number, input: GenerateInput, progress: Progress): Promise<Result<{ asset: Asset; chunks: { chars: number; seconds: number }[]; device: string; modelVersion: string }>> {
    if (!this.engine) return fail('E_UNAVAILABLE', { message: this.unavailableReason });
    const chunks = chunkForTts(input.text);
    if (chunks.length === 0) return fail('E_INVALID', { message: 'The line has no text to speak.' });
    let referenceWav: string | undefined;
    if (input.referenceAssetId) {
      const p = await this.projects.assetFilePath(windowId, input.projectId, input.referenceAssetId);
      if (!p) return fail('E_NOT_FOUND', { message: 'The voice reference take is missing. Choose another reference or clear it.' });
      referenceWav = p;
    }
    const prep = await this.projects.prepareGenerated(windowId, input.projectId);
    if (!prep.ok) return prep;
    const started = Date.now();
    try {
      progress({ lineId: input.lineId, stage: 'loading', chunk: 0, of: chunks.length });
      const loaded = await this.engine.load();
      const r = await this.engine.synthesize(
        {
          chunks,
          outPath: prep.value.tmpPath,
          seed: input.params.seed,
          cfgValue: input.params.cfgValue,
          inferenceTimesteps: input.params.inferenceTimesteps,
          pauseMs: input.params.pauseMs,
          ...(input.params.style.trim() ? { style: input.params.style.trim() } : {}),
          ...(referenceWav ? { referenceWav } : {}),
        },
        (chunk, of) => progress({ lineId: input.lineId, stage: 'generating', chunk, of }),
      );
      progress({ lineId: input.lineId, stage: 'saving', chunk: chunks.length, of: chunks.length });
      const asset = await this.projects.adoptGenerated(windowId, input.projectId, prep.value, `Voice ${input.lineId}.wav`, 'voxcpm2');
      if (!asset.ok) return asset;
      // Counts and timings only: line text never goes to the log (IPC_SPEC §7.7).
      this.log.info('voice', 'line generated', { chunks: chunks.length, seconds: r.durationSec, wallSeconds: Math.round((Date.now() - started) / 100) / 10, device: loaded.device });
      return ok({ asset: asset.value, chunks: r.chunks.map((c) => ({ chars: c.chars, seconds: c.durationSec })), device: loaded.device, modelVersion: loaded.modelVersion });
    } catch (e) {
      await rm(prep.value.tmpPath, { force: true }).catch(() => undefined);
      if (e instanceof SidecarError) {
        this.log.warn('voice', 'generation failed', { kind: e.kind });
        switch (e.kind) {
          case 'cancelled':
            return fail('E_CONFLICT', { message: 'Generation was stopped.' });
          case 'memory':
            return fail('E_UNAVAILABLE', { message: 'The voice engine ran out of memory. Close other apps, or set MS_VOXCPM_DEVICE=cpu (see the voice setup guide).' });
          case 'timeout':
            return fail('E_UNAVAILABLE', { message: 'The voice engine took too long and was restarted. Try a shorter line.' });
          case 'crashed':
            return fail('E_UNAVAILABLE', { message: 'The voice engine stopped unexpectedly. Try again; details are in the log.' });
          default:
            return fail('E_UNAVAILABLE', { message: 'The voice engine could not generate this line. Details are in the log.' });
        }
      }
      throw e;
    }
  }

  cancel(windowId: number, projectId: string): Result<null> {
    if (!this.projects.ownedBy(projectId, windowId)) return fail('E_NOT_FOUND');
    this.engine?.cancel();
    return ok(null);
  }

  stop(): void {
    this.engine?.stop();
  }
}
