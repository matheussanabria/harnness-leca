// @ts-check
"use strict";
/**
 * Measures the milestone MP4 (measurement only, nothing is changed): streams and durations (ffprobe), integrated loudness
 * and true peak (ffmpeg ebur128), silence gaps, frozen video, size, and one PNG per scene (the instant the scene's focal
 * block has settled, taken from render.json). Writes metrics.json and the frames next to the MP4.
 *   node tools/video-spike/marco-measure.js
 */
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const DIR = path.resolve(__dirname, "..", "..", "docs", "features", "video-do-zero", "motion-2", "marco-visual-e-som");
const MP4 = path.join(DIR, "marco.mp4");

/** ffmpeg writes its report to stderr. @param {string[]} args @returns {string} */
function ffmpegLog(args) {
  return String(spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { encoding: "utf8", maxBuffer: 1 << 28 }).stderr || "");
}
const num = (/** @type {RegExpMatchArray | null} */ m) => (m ? Number(m[1]) : null);

function main() {
  const render = JSON.parse(fs.readFileSync(path.join(DIR, "render.json"), "utf8"));
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", MP4], { encoding: "utf8" }));
  const stream = (/** @type {string} */ type) => probe.streams.find((/** @type {any} */ s) => s.codec_type === type);
  const v = stream("video");
  const a = stream("audio");
  const loud = ffmpegLog(["-i", MP4, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const summary = loud.slice(loud.lastIndexOf("Summary:"));
  const sil = ffmpegLog(["-i", MP4, "-map", "0:a:0", "-af", "silencedetect=n=-45dB:d=0.35", "-f", "null", "-"]);
  const gaps = [...sil.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map((m) => ({ fromS: +Number(m[1]).toFixed(2), toS: +Number(m[2]).toFixed(2) }));
  const frozen = ffmpegLog(["-i", MP4, "-vf", "freezedetect=n=-60dB:d=0.3", "-map", "0:v:0", "-f", "null", "-"]);
  const freezes = [...frozen.matchAll(/freeze_duration: ([\d.]+)/g)].map((m) => Number(m[1]));
  // per scene: how long the voice lasts against the scene, and the room left before the next scene starts
  const scenes = render.scenes.map((/** @type {any} */ s, i) => ({ id: s.id, startS: render.sceneStartsMs[i] / 1000, durS: s.durMs / 1000, voiceEndS: +((render.sceneStartsMs[i] + s.speechEndMs) / 1000).toFixed(2), marginMs: s.durMs - s.speechEndMs }));
  const frames = [];
  for (let i = 0; i < render.scenes.length; i += 1) {
    const t = (render.sceneStartsMs[i] + render.scenes[i].durMs * 0.8) / 1000; // late in the scene: every block has entered
    const file = `${String(i + 1).padStart(2, "0")}-${render.scenes[i].id}.png`;
    execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", t.toFixed(3), "-i", MP4, "-frames:v", "1", path.join(DIR, file)]);
    frames.push({ file, atS: +t.toFixed(2) });
  }
  const metrics = {
    file: "marco.mp4", bytes: fs.statSync(MP4).size,
    video: { codec: v.codec_name, width: v.width, height: v.height, fps: v.r_frame_rate, durationS: Number(v.duration), frames: Number(v.nb_frames) },
    audio: { codec: a.codec_name, sampleRate: Number(a.sample_rate), channels: a.channels, durationS: Number(a.duration) },
    containerDurationS: Number(probe.format.duration),
    loudness: { integratedLufs: num(summary.match(/I:\s+(-?[\d.]+) LUFS/)), truePeakDbtp: num(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)), loudnessRangeLu: num(summary.match(/LRA:\s+([\d.]+) LU/)), plannedByMix: render.audio },
    silenceGapsOver350msBelowMinus45dB: gaps,
    freezedetect: { spans: freezes.length, frozenS: +freezes.reduce((x, y) => x + y, 0).toFixed(2) },
    scenes, frames, voice: render.voice, exportSeconds: render.exportSeconds, warnings: render.warnings,
  };
  fs.writeFileSync(path.join(DIR, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
  console.log(JSON.stringify(metrics, null, 2));
}

main();
