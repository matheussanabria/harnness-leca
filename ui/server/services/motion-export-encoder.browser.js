// @ts-nocheck
// Runs INSIDE the headless browser of a motion export job (EP-24.05), never in Node and never on the public server:
// motion-export-encode.service.js serves it, with mediabunny and gifenc, through page.route on a localhost origin
// (WebCodecs needs a secure context). Frames arrive one at a time as base64 PNG, so memory stays flat.
import { Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, CanvasSource, AudioBufferSource, QUALITY_HIGH, canEncodeVideo, canEncodeAudio } from "./mediabunny.mjs";
import { GIFEncoder, quantize, applyPalette } from "./gifenc.esm.js";

const CODEC = { mp4: "avc", webm: "vp9" };
const AUDIO_BITRATE = 96000; // mono voice and effects
let job = null;

function bytesFromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

/** Float32 little-endian samples from base64. */
function floatsFromBase64(b64) {
  const bytes = bytesFromBase64(b64);
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
}

function base64FromBytes(bytes) {
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

window.__encoder = {
  /** Formats this browser can produce at the given size. */
  async probe(width = 1280, height = 720) {
    const out = { gif: true };
    for (const [format, codec] of Object.entries(CODEC)) {
      try { out[format] = await canEncodeVideo(codec, { width, height, bitrate: QUALITY_HIGH }); } catch { out[format] = false; }
    }
    return out;
  },

  /** Which audio codecs this browser can encode (mono) at the mix rate: AAC for MP4, Opus for WebM (EP-30.09). */
  async probeAudio(rate = 48000) {
    const out = {};
    for (const codec of ["aac", "opus"]) {
      try { out[codec] = await canEncodeAudio(codec, { numberOfChannels: 1, sampleRate: rate, bitrate: AUDIO_BITRATE }); } catch { out[codec] = false; }
    }
    return out;
  },

  /** audio, when given, is { codec: "aac" | "opus", rate }: a mono track is added; its samples follow through audioChunk. */
  async start({ format, width, height, fps, audio }) {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { willReadFrequently: format === "gif" });
    job = { format, width, height, fps, canvas, ctx, frames: 0 };
    if (format === "gif") {
      job.gif = GIFEncoder();
      return;
    }
    if (!CODEC[format]) throw new Error(`unknown format ${format}`);
    job.target = new BufferTarget();
    job.output = new Output({
      format: format === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
      target: job.target,
    });
    job.source = new CanvasSource(canvas, { codec: CODEC[format], bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
    job.output.addVideoTrack(job.source, { frameRate: fps });
    if (audio) {
      job.audioRate = audio.rate;
      job.audio = new AudioBufferSource({ codec: audio.codec, bitrate: AUDIO_BITRATE });
      job.output.addAudioTrack(job.audio);
    }
    await job.output.start();
  },

  async frame(b64, index) {
    if (!job) throw new Error("encoder not started");
    const bitmap = await createImageBitmap(new Blob([bytesFromBase64(b64)], { type: "image/png" }));
    job.ctx.drawImage(bitmap, 0, 0, job.width, job.height);
    bitmap.close();
    if (job.gif) {
      const { data } = job.ctx.getImageData(0, 0, job.width, job.height);
      const palette = quantize(data, 256);
      job.gif.writeFrame(applyPalette(data, palette), job.width, job.height, { palette, delay: Math.round(1000 / job.fps) });
    } else {
      await job.source.add(index / job.fps, 1 / job.fps);
    }
    job.frames += 1;
    return job.frames;
  },

  /** Next samples of the audio track (mono, little-endian float32 as base64), in time order. */
  async audioChunk(b64) {
    if (!job || !job.audio) throw new Error("audio track not started");
    const data = floatsFromBase64(b64);
    const buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: job.audioRate });
    buffer.copyToChannel(data, 0);
    await job.audio.add(buffer);
  },

  async finish() {
    if (!job) throw new Error("encoder not started");
    let bytes;
    if (job.gif) {
      job.gif.finish();
      bytes = job.gif.bytes();
    } else {
      await job.output.finalize();
      bytes = new Uint8Array(job.target.buffer);
    }
    job = null;
    return base64FromBytes(bytes);
  },

  async cancel() {
    try { await job?.output?.cancel(); } catch { /* already finished or never started */ }
    job = null;
  },
};
window.__encoderReady = true;
