// @ts-check
"use strict";
/**
 * What the sound mix of a video is made from (EP-30.09, EP-30.26): the scenes with their real duration, the voice of each
 * scene (minus the muted ones), the volumes the person saved and the music. The export and the preview of the mix both read
 * it from here, so what the person hears is what the file gets.
 */
const path = require("path");
const { MotionError } = require("./motion-store.service");
const { readVideoScenes, compiledStatsOf, SCREEN: VIDEO_SCREEN } = require("./video-scenes-store.service");
const { audioRefusal } = require("./video-narration.service");
const { spokenScenes } = require("./video-narration-state.service");
const { voiceFromStore, buildMixPlan } = require("./video-audio-mix-plan.service");
const { renderMix } = require("./video-audio-mix.service");
const { validateMusic } = require("./video-music.service");
const { speechFromStore } = require("./video-music-track.service");
const { getPrototypesBaseDir } = require("./prototype-storage.service");
const { readSettings } = require("./video-audio-settings.service");
const { encodeWav16 } = require("./video-audio-wav.service");

/** The music of a request (EP-30.18), checked against the person's music folder. @param {unknown} raw @returns {any} the validated track */
function musicOf(raw) {
  const checked = validateMusic(raw);
  if (!checked.ok) throw new MotionError(400, "invalid_music", /** @type {any} */ (checked).errors.map((/** @type {any} */ e) => `${e.path}: ${e.message}`).join("; "), { fields: /** @type {any} */ (checked).errors });
  return checked.music;
}

/** @param {string} projectDir @param {string} protoId @returns {any} the saved music of the video as a validated track, or undefined when there is none */
function savedMusicOf(projectDir, protoId) {
  const { music, gains, duck } = readSettings(path.join(getPrototypesBaseDir(projectDir), protoId));
  return music ? musicOf({ file: music.file, licence: music.licence, gainDb: gains.music, duck: { underVoiceDb: duck } }) : undefined;
}

/**
 * @param {string} projectDir @param {string} protoId @param {string} screenId @param {any} [music] a validated music track (musicOf)
 * @returns {{ scenes: any, voice: Record<string, { wav: string }>, mix: any, entries?: any[], music?: any, speech?: any }}
 */
function audioSourceOf(projectDir, protoId, screenId, music) {
  const stored = screenId === VIDEO_SCREEN ? readVideoScenes(projectDir, protoId) : null;
  if (!stored) throw new MotionError(400, "audio_unavailable", "Audio is only available for a video made from scenes.");
  const stats = compiledStatsOf(projectDir, protoId, stored.doc); // block anchors of the cues (focal-in, secondary-in:<n>) and the real durations
  const doc = /** @type {any} */ (stored.doc);
  const scenes = stats ? { ...doc, scenes: doc.scenes.map((/** @type {any} */ s, /** @type {number} */ i) => ({ ...s, dur: stats.durs[i] })) } : doc; // a scene without dur has its reading time
  const protoDir = path.join(getPrototypesBaseDir(projectDir), protoId);
  const spoken = { ...doc, scenes: spokenScenes(projectDir, protoId, doc) }; // a removed caption leaves no voice behind (EP-30.20)
  const settings = readSettings(protoDir);
  const voice = Object.fromEntries(Object.entries(voiceFromStore(protoDir, spoken)).filter(([id]) => !settings.muted.includes(id))); // a muted scene keeps its time and loses its voice
  const mix = { tracks: [{ kind: "voice", gainDb: settings.gains.voice }, { kind: "sfx", gainDb: settings.gains.sfx }] };
  return { scenes, voice, mix, ...(stats ? { entries: stats.entries } : {}), ...(music ? { music, speech: speechFromStore(protoDir, spoken) } : {}) };
}

/**
 * Renders the mix the export would encode, as a WAV the Atelier can play (EP-30.26 RF5). Nothing is written to disk.
 * @param {string} projectDir @param {string} protoId
 * @returns {{ wav: Buffer, durationMs: number, lufs: number | null, truePeakDb: number, music?: { file: string, licence: string }, warnings: string[] }}
 */
function renderPreview(projectDir, protoId) {
  const refused = audioRefusal(projectDir, protoId);
  if (refused) throw new MotionError(409, refused.code, refused.message);
  const source = audioSourceOf(projectDir, protoId, VIDEO_SCREEN, savedMusicOf(projectDir, protoId));
  const durationMs = source.scenes.scenes.reduce((/** @type {number} */ sum, /** @type {any} */ s) => sum + s.dur, 0);
  const mix = renderMix(buildMixPlan({ doc: source.scenes, voice: source.voice, mix: source.mix, entries: source.entries, music: source.music, speech: source.speech, durationMs }));
  if (mix.silent) throw new MotionError(422, "audio_empty", "Não há voz nem efeito para ouvir. Gere a narração ou adicione um efeito.");
  return { wav: encodeWav16(mix.pcm, mix.rate), durationMs: mix.durationMs, lufs: mix.lufs, truePeakDb: mix.truePeakDb, ...(mix.music ? { music: mix.music } : {}), warnings: mix.warnings };
}

module.exports = { musicOf, savedMusicOf, audioSourceOf, renderPreview };
