// @ts-check
"use strict";
/**
 * Mix plan of a generated video (EP-30.09, contract audio-mix@1 in motion-2-contracts.md section 7): which sound plays
 * when. Scene start offsets are the running sum of the scene durations (the compiler lays scenes one after the other,
 * with hard cuts), the voice of a scene starts with the scene and a `sfx` cue plays at scene start + t. The plan is plain
 * data and ordered, so the same scenes always give the same plan. Music (EP-30.18) is optional: a validated track and the
 * speech windows give `plan.music`; without it the plan has no `music` key at all and the mix is what it was.
 */
const fs = require("fs");
const path = require("path");
const { hasEffect } = require("./video-sfx.service");
const { readTiming, timingFile } = require("./video-timing-store.service");
const { cueOf } = require("./video-audio-cues.service");

/** The music of the plan: the validated track and where the voice speaks (absolute ms). The file path stays out of the printable plan. @param {any} music @param {{ fromMs: number, toMs: number }[]} windows */
function musicOf(music, windows) {
  const out = { ...music, windows };
  Object.defineProperty(out, "abs", { value: music.abs, enumerable: false });
  return out;
}

const RATE = 48000;
const DEFAULT_MIX = Object.freeze({
  loudness: { targetLufs: -16, truePeakDb: -1 },
  tracks: [{ kind: "voice", gainDb: 0 }, { kind: "sfx", gainDb: -6 }],
});
const FADE_MS = 8; // short edge fades on every clip so a cut sample never clicks
const KIND_ORDER = { voice: 0, sfx: 1 };

/** @param {unknown} v @param {number} lo @param {number} hi @param {number} fallback */
const gainOr = (v, lo, hi, fallback) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : fallback);

/** @param {any} mix optional audio-mix@1 override @returns {{ loudness: { targetLufs: number, truePeakDb: number }, gains: { voice: number, sfx: number } }} */
function settingsOf(mix) {
  const tracks = Array.isArray(mix && mix.tracks) ? mix.tracks : [];
  const gain = (/** @type {string} */ kind, /** @type {number} */ fallback) => gainOr(tracks.find((/** @type {any} */ t) => t && t.kind === kind)?.gainDb, -60, 12, fallback);
  return {
    loudness: {
      targetLufs: gainOr(mix?.loudness?.targetLufs, -30, -6, DEFAULT_MIX.loudness.targetLufs),
      truePeakDb: gainOr(mix?.loudness?.truePeakDb, -6, 0, DEFAULT_MIX.loudness.truePeakDb),
    },
    gains: { voice: gain("voice", 0), sfx: gain("sfx", -6) },
  };
}

/**
 * The voice file of each scene from the timing@1 files kept next to the voice cache.
 * @param {string} protoDir folder of the prototype @param {any} doc video-scenes@1
 * @returns {Record<string, { wav: string }>}
 */
function voiceFromStore(protoDir, doc) {
  /** @type {Record<string, { wav: string }>} */ const out = {};
  const audioDir = path.join(protoDir, "audio", "voice");
  for (const scene of doc.scenes || []) {
    const timing = readTiming(timingFile(audioDir, scene.id));
    const wav = timing && typeof timing.audio === "string" ? path.join(protoDir, ...timing.audio.split("/")) : "";
    if (wav && wav.startsWith(protoDir + path.sep) && fs.existsSync(wav)) out[scene.id] = { wav };
  }
  return out;
}

/**
 * @param {{ doc: any, voice?: Record<string, { wav: string }>, mix?: any, durationMs?: number, entries?: ({ focal: number, secondary: number[] } | undefined)[], music?: any, speech?: Record<string, { fromMs: number, toMs: number }[]> }} input
 *   doc: video-scenes@1; voice: sceneId to the WAV spoken in it; mix: optional audio-mix@1; durationMs: video length (default: the scenes); entries: when the blocks of each scene enter (compile stats.entries), to place the v2 cue anchors; music: a track from validateMusic; speech: speech windows per scene, relative to its start (speechFromStore)
 * @returns {{ schema: "audio-mix@1", rate: number, durationMs: number, loudness: { targetLufs: number, truePeakDb: number }, fadeMs: number,
 *   clips: { kind: "voice" | "sfx", scene: string, startMs: number, gainDb: number, wav?: string, cue?: string }[], warnings: string[], music?: any }}
 */
function buildMixPlan(input) {
  const { loudness, gains } = settingsOf(input.mix);
  /** @type {any[]} */ const clips = [];
  /** @type {string[]} */ const warnings = [];
  /** @type {{ fromMs: number, toMs: number }[]} */ const windows = [];
  let start = 0;
  (input.doc.scenes || []).forEach((/** @type {any} */ scene, index) => {
    const voice = input.voice && input.voice[scene.id];
    if (voice) clips.push({ kind: "voice", scene: scene.id, startMs: start, gainDb: gains.voice, wav: voice.wav });
    if (voice && input.speech && input.speech[scene.id]) windows.push(...input.speech[scene.id].map((w) => ({ fromMs: start + w.fromMs, toMs: start + w.toMs })));
    for (const raw of Array.isArray(scene.sfx) ? scene.sfx : []) {
      const cue = cueOf(raw, input.entries && input.entries[index]);
      if (!cue.name || !hasEffect(cue.name)) { warnings.push(`Scene "${scene.id}": ${cue.warning || `the sound effect "${cue.name}" does not exist`} and was skipped.`); continue; }
      clips.push({ kind: "sfx", scene: scene.id, startMs: start + cue.t, gainDb: gains.sfx, cue: cue.name });
    }
    start += scene.dur;
  });
  clips.sort((a, b) => a.startMs - b.startMs || KIND_ORDER[/** @type {"voice"|"sfx"} */ (a.kind)] - KIND_ORDER[/** @type {"voice"|"sfx"} */ (b.kind)]);
  if (!clips.length) warnings.push("The video has no voice and no sound effect, so there is nothing to mix.");
  const plan = { schema: /** @type {const} */ ("audio-mix@1"), rate: RATE, durationMs: input.durationMs ?? start, loudness, fadeMs: FADE_MS, clips, warnings };
  return input.music ? { ...plan, music: musicOf(input.music, windows) } : plan; // no music: the plan is exactly what it was
}

module.exports = { buildMixPlan, voiceFromStore, DEFAULT_MIX, RATE };
