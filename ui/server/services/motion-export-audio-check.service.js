// @ts-check
"use strict";
/**
 * Check of an exported file when audio was requested (EP-30.09): the file must have an audio track, and the track must
 * last as long as the video (one frame of difference at most). A silent file is refused. Reads the file with mediabunny
 * in Node; no ffmpeg.
 */
const { findModuleFile } = require("./motion-export-encode.service");

/** @returns {any} mediabunny for Node: this checkout's copy, or the main checkout's (worktrees share it) */
function loadMediabunny() {
  try { return require("mediabunny"); } catch { return require(findModuleFile(["mediabunny", "dist", "bundles", "mediabunny.cjs"])); }
}

/**
 * @param {Uint8Array} bytes an MP4 or WebM file
 * @returns {Promise<{ videoSeconds: number, audio: { codec: string | null, seconds: number } | null }>}
 */
async function inspectExport(bytes) {
  const { Input, BufferSource, ALL_FORMATS } = loadMediabunny();
  const input = new Input({ source: new BufferSource(bytes), formats: ALL_FORMATS });
  const video = await input.getPrimaryVideoTrack();
  const audio = await input.getPrimaryAudioTrack();
  return {
    videoSeconds: video ? await video.computeDuration() : 0,
    audio: audio ? { codec: (await audio.getCodec()) || null, seconds: await audio.computeDuration() } : null,
  };
}

/**
 * @param {{ videoSeconds: number, audio: { codec: string | null, seconds: number } | null }} info from inspectExport
 * @param {number} fps
 * @returns {{ ok: boolean, code?: "audio_missing" | "audio_duration", message?: string }}
 */
function checkAudioTrack(info, fps) {
  if (!info.audio || info.audio.seconds <= 0) return { ok: false, code: "audio_missing", message: "Audio was requested but the exported file has no sound track." };
  const diff = Math.abs(info.audio.seconds - info.videoSeconds);
  if (diff > 1 / fps + 0.001) return { ok: false, code: "audio_duration", message: `The audio lasts ${info.audio.seconds.toFixed(3)} s and the video ${info.videoSeconds.toFixed(3)} s (more than one frame apart).` };
  return { ok: true };
}

module.exports = { inspectExport, checkAudioTrack };
