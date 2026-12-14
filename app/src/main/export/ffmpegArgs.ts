// The one function that builds FFmpeg's arguments for an export (API_SPEC §4.1; EXPORT_ENGINE §4; DEC-044).
// Everything comes from numbers and paths main chose; no user text reaches the command line. Inputs are raw RGBA
// frames on standard input and the mix WAV in staging; inputs and output are limited to the file and pipe
// protocols (DEC-035, SR-43). Video uses one H.264 encoder per platform and audio only aac (no x264, DEC-044).

/**
 * The H.264 encoder an export uses (DEC-044 item 3 and its 2026-12-14 note): VideoToolbox on macOS, and on
 * Windows Media Foundation's `h264_mf`, the fallback DEC-029 proposes. The hardware encoders (Quick Sync,
 * NVENC, AMF) wait for B-05 and B-06. Other platforms have none.
 */
export type VideoEncoder = 'h264_videotoolbox' | 'h264_mf';
export function videoEncoderFor(platform: string): VideoEncoder | undefined {
  if (platform === 'darwin') return 'h264_videotoolbox';
  if (platform === 'win32') return 'h264_mf';
  return undefined;
}

export interface EncodeSpec {
  encoder: VideoEncoder;
  /** Rendered frame size (the project's canvas). */
  srcWidth: number;
  srcHeight: number;
  /** Output size (the preset's), rounded down to even numbers for 4:2:0. */
  width: number;
  height: number;
  fps: number;
  frames: number;
  sampleRate: number;
  videoKbps: number;
  audioKbps: number;
  /** Absolute paths main chose: the mix in staging and the temporary output. */
  audioPath: string;
  outputPath: string;
}

const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
const int = (n: number, what: string) => {
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${what} must be a positive integer`);
  return String(n);
};

export function ffmpegArgs(s: EncodeSpec): string[] {
  const seconds = s.frames / s.fps;
  // WebGL rows arrive bottom-up: vflip puts them right. Then scale to the preset with BT.709 and 4:2:0.
  const vf = `vflip,scale=${even(s.width)}:${even(s.height)}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    // Input 0: raw frames on standard input.
    '-protocol_whitelist',
    'pipe',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    `${int(s.srcWidth, 'width')}x${int(s.srcHeight, 'height')}`,
    '-framerate',
    int(s.fps, 'fps'),
    '-i',
    'pipe:0',
    // Input 1: the mix, a file in the job's staging folder.
    '-protocol_whitelist',
    'file',
    // Only the WAV demuxer reads it, whatever its bytes say (security review F3).
    '-f',
    'wav',
    '-i',
    `file:${s.audioPath}`,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-vf',
    vf,
    '-c:v',
    s.encoder,
    '-b:v',
    `${int(s.videoKbps, 'video bitrate')}k`,
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-colorspace',
    'bt709',
    '-r',
    int(s.fps, 'fps'),
    '-frames:v',
    int(s.frames, 'frames'),
    '-c:a',
    'aac',
    '-b:a',
    `${int(s.audioKbps, 'audio bitrate')}k`,
    '-ar',
    int(s.sampleRate, 'sample rate'),
    '-ac',
    '2',
    '-t',
    seconds.toFixed(6),
    '-movflags',
    '+faststart',
    '-f',
    'mp4',
    '-y',
    `file:${s.outputPath}`,
  ];
}

/** Whether `ffmpeg -hide_banner -encoders` lists both encoders the export uses. */
export function hasExportEncoders(encodersOutput: string, video: VideoEncoder): boolean {
  const names = new Set(encodersOutput.split('\n').map((l) => l.trim().split(/\s+/)[1]));
  return names.has(video) && names.has('aac');
}
