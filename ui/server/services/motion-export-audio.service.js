// @ts-check
"use strict";
/**
 * Audio side of a motion export (EP-30.09): which codec and container the browser can produce, the mix that is encoded
 * and how its samples travel to the encoder page. Everything here runs in Node; the encoder page only encodes PCM.
 * Without the `audio` option none of this runs and the export is exactly what it was before.
 */
const { buildMixPlan } = require("./video-audio-mix-plan.service");
const { renderMix } = require("./video-audio-mix.service");

const CHUNK_SECONDS = 2; // samples sent to the page per call: 2 s of mono float32 is about 380 KB

class AudioExportError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * Picks the container and audio codec from what the browser can encode. AAC goes in MP4 and Opus in WebM; an MP4 that
 * cannot have AAC becomes a WebM with Opus when the browser can make one; with no usable codec the video is exported
 * without sound. None of these fail the export: the reason goes into `warnings`.
 * @param {"mp4" | "webm" | "gif"} format
 * @param {{ mp4?: boolean, webm?: boolean }} video what the browser can encode as video
 * @param {{ aac?: boolean, opus?: boolean }} audio what the browser can encode as audio
 * @returns {{ format: "mp4" | "webm" | "gif", codec: "aac" | "opus" | null, warnings: string[] }}
 */
function chooseAudio(format, video, audio) {
  if (format === "gif") return { format, codec: null, warnings: ["GIF has no sound: exported without audio."] };
  if (format === "mp4" && audio.aac) return { format, codec: "aac", warnings: [] };
  if (format === "webm" && audio.opus) return { format, codec: "opus", warnings: [] };
  if (format === "mp4" && audio.opus && video.webm) return { format: "webm", codec: "opus", warnings: ["This browser cannot encode AAC: exported as WebM with Opus audio."] };
  return { format, codec: null, warnings: [`This browser cannot encode ${format === "mp4" ? "AAC" : "Opus"} audio: exported without sound.`] };
}

/**
 * Plans and renders the mix before any frame is captured, so a missing sound source fails in a second, not after the video.
 * @param {{ scenes: any, voice?: Record<string, { wav: string }>, mix?: any, entries?: any[], music?: any, speech?: any }} audio @param {number} frames @param {number} fps
 * @returns {ReturnType<typeof renderMix>}
 */
function prepareMix(audio, frames, fps) {
  const plan = buildMixPlan({ doc: audio.scenes, voice: audio.voice, mix: audio.mix, entries: audio.entries, music: audio.music, speech: audio.speech, durationMs: (frames * 1000) / fps });
  const mix = renderMix(plan);
  if (mix.silent) throw new AudioExportError("audio_empty", "Audio was requested but the video has no voice and no sound effect to play.");
  return mix;
}

/**
 * Sends the mix to the encoder page in order.
 * @param {{ audioChunk: (samples: Float32Array) => Promise<unknown> }} encoder @param {{ pcm: Float32Array, rate: number }} mix @param {() => void} [check] called between chunks (cancellation)
 */
async function pushAudio(encoder, mix, check) {
  const size = CHUNK_SECONDS * mix.rate;
  for (let at = 0; at < mix.pcm.length; at += size) {
    check?.();
    await encoder.audioChunk(mix.pcm.subarray(at, at + size));
  }
}

module.exports = { chooseAudio, prepareMix, pushAudio, AudioExportError };
