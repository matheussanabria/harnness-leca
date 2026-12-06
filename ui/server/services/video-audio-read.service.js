// @ts-check
"use strict";
/** What the audio panel of the Atelier shows (EP-30.26): the tracks on the video timeline, the saved settings and the choices. */
const path = require("path");
const { readVideoScenes, compiledStatsOf, VideoScenesError } = require("./video-scenes-store.service");
const { getPrototypesBaseDir } = require("./prototype-storage.service");
const { spokenScenes } = require("./video-narration-state.service");
const { voiceFromStore } = require("./video-audio-mix-plan.service");
const { cueOf } = require("./video-audio-cues.service");
const { EFFECT_NAMES } = require("./video-sfx.service");
const { readSettings, listMusicFiles, LIMITS } = require("./video-audio-settings.service");
const { LICENCES } = require("./video-music.service");

/** @param {string} projectDir @param {string} protoId */
function readAudio(projectDir, protoId) {
  const stored = readVideoScenes(projectDir, protoId);
  if (!stored) throw new VideoScenesError(404, "no_video", "Este protótipo não tem um vídeo feito de cenas.", {});
  const doc = /** @type {any} */ (stored.doc);
  const stats = compiledStatsOf(projectDir, protoId, doc);
  const protoDir = path.join(getPrototypesBaseDir(projectDir), protoId);
  const settings = readSettings(protoDir);
  const voice = voiceFromStore(protoDir, { ...doc, scenes: spokenScenes(projectDir, protoId, doc) });
  let start = 0;
  const scenes = doc.scenes.map((/** @type {any} */ s, /** @type {number} */ i) => {
    const dur = stats ? stats.durs[i] : s.dur || 0;
    const sfx = (Array.isArray(s.sfx) ? s.sfx : []).map((/** @type {any} */ raw) => {
      const cue = cueOf(raw, stats && stats.entries[i]);
      return { name: String(raw.name ?? raw.cue ?? ""), at: raw.at ?? raw.t, t: cue.warning ? null : cue.t };
    });
    const out = { id: s.id, index: i, start, dur, hasVoice: Boolean(voice[s.id]), muted: settings.muted.includes(s.id), sfx };
    start += dur;
    return out;
  });
  return { rev: stored.rev, title: doc.title, totalMs: start, scenes, settings, options: { effects: [...EFFECT_NAMES], licences: [...LICENCES], limits: LIMITS, music: listMusicFiles() } };
}

module.exports = { readAudio };
