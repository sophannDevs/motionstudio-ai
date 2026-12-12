// TE-11 capture: copies every render quantum of its input, tagged with the frame it starts at,
// so the main thread can place samples by position and detect a gap instead of shifting data.
class Recorder extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0];
    // An input with no active source has 0 channels: report it as silence, so silence is not mistaken for a gap.
    if (ch && ch.length > 0) this.port.postMessage({ frame: currentFrame, l: ch[0].slice(), r: (ch[1] ?? ch[0]).slice() });
    else this.port.postMessage({ frame: currentFrame, l: null, r: null });
    return true;
  }
}
registerProcessor("te11-recorder", Recorder);
