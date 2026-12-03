// @ts-check
"use strict";
/**
 * Measures the F4b demo MP4 (EP-30.18), measurement only (ffmpeg and ffprobe, nothing is changed or exported):
 * integrated loudness and true peak (ebur128), the longest silence (silencedetect, -50 dB), the level of the last 1.2 s in
 * 100 ms steps, and the voice minus music loudness inside the speech windows (from stems.json written by f4b-render.js).
 *   node tools/video-spike/f4b-measure.js <outDir>      reads demo-f4b.mp4, render.json, stems.json; writes metrics.json
 */
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const dir = path.resolve(process.argv[2] || ".");
const mp4 = path.join(dir, "demo-f4b.mp4");
const SILENCE_DB = -50;
const num = (/** @type {RegExpMatchArray | null} */ m) => (m ? Number(m[1]) : null);
/** @param {string[]} args @returns {string} ffmpeg writes its report to stderr */
const ffmpegLog = (args) => String(spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { encoding: "utf8", maxBuffer: 1 << 28 }).stderr || "");

function main() {
  const render = JSON.parse(fs.readFileSync(path.join(dir, "render.json"), "utf8"));
  const stems = JSON.parse(fs.readFileSync(path.join(dir, "stems.json"), "utf8"));
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", mp4], { encoding: "utf8" }));
  const stream = (/** @type {string} */ t) => probe.streams.find((/** @type {any} */ s) => s.codec_type === t);
  const loud = ffmpegLog(["-i", mp4, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const summary = loud.slice(loud.lastIndexOf("Summary:"));
  const sil = ffmpegLog(["-i", mp4, "-map", "0:a:0", "-af", `silencedetect=n=${SILENCE_DB}dB:d=0.1`, "-f", "null", "-"]);
  const silences = [...sil.matchAll(/silence_duration: ([\d.]+)/g)].map((m) => Number(m[1]));
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", mp4, "-map", "0:a:0", "-f", "f32le", "-ac", "1", "-ar", "48000", "-"], { maxBuffer: 1 << 29 });
  const x = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 4));
  const rmsDb = (/** @type {number} */ from, /** @type {number} */ to) => {
    let s = 0;
    for (let i = from; i < to; i += 1) s += x[i] * x[i];
    return +(10 * Math.log10(s / Math.max(1, to - from) + 1e-20)).toFixed(1);
  };
  const tail = Array.from({ length: 12 }, (_, k) => rmsDb(x.length - (12 - k) * 4800, x.length - (11 - k) * 4800));
  const metrics = {
    file: "demo-f4b.mp4", bytes: fs.statSync(mp4).size, containerDurationS: Number(probe.format.duration),
    video: { codec: stream("video").codec_name, durationS: Number(stream("video").duration) }, audio: { codec: stream("audio").codec_name, durationS: Number(stream("audio").duration) },
    loudness: { integratedLufs: num(summary.match(/I:\s+(-?[\d.]+) LUFS/)), truePeakDbtp: num(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)), plannedByMix: render.audio },
    silence: { thresholdDb: SILENCE_DB, longestS: silences.length ? Math.max(...silences) : 0, countAbove100ms: silences.length, limitS: 0.8 },
    finalFade: { mp4Rms100msDbLast1200ms: tail, musicStemDbPer100msLast1200ms: stems.musicTailDbPer100ms, musicLastSample: stems.musicLastSample },
    voiceMinusMusic: { lu: stems.voiceMinusMusicLu, voiceInSpeechLufs: stems.voiceInSpeechLufs, musicInSpeechLufs: stems.musicInSpeechLufs, goalLu: [14, 22], stemSumError: stems.maxSumError },
    music: render.music, exportSeconds: render.exportSeconds, warnings: render.warnings,
  };
  fs.writeFileSync(path.join(dir, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
  console.log(JSON.stringify(metrics, null, 2));
}

main();
