// @ts-check
"use strict";
/**
 * Sound settings of a video made from scenes (EP-30.26): the volume of each track, how far the music drops under the voice,
 * the music (a file of the person's music folder and its licence) and the scenes whose voice is muted. Saved next to the
 * prototype (audio/mix-settings.json) and read by the export and by the preview of the mix. Nothing here touches the
 * scenes, so changing a volume never creates a new version of the video.
 */
const fs = require("fs");
const path = require("path");
const { validateMusic, musicDirOf, ALLOWED_EXTENSIONS, insideRepository } = require("./video-music.service");

const FILE = path.join("audio", "mix-settings.json");
const LIMITS = Object.freeze({ voice: [-60, 12], sfx: [-60, 12], music: [-40, 0], duck: [-24, 0] });
const DEFAULTS = Object.freeze({ gains: { voice: 0, sfx: -6, music: -10 }, duck: -10, music: null, muted: [] });

class AudioSettingsError extends Error {
  /** @param {string} code @param {string} message @param {{ path: string, message: string }[]} fields */
  constructor(code, message, fields) {
    super(message);
    this.status = 422;
    this.code = code;
    this.fields = fields;
  }
}

/** @typedef {{ gains: { voice: number, sfx: number, music: number }, duck: number, music: { file: string, licence: string } | null, muted: string[] }} AudioSettings */

/** @param {string} protoDir @returns {AudioSettings} what was saved, or the defaults */
function readSettings(protoDir) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(protoDir, FILE), "utf8"));
    if (raw && raw.schema === "video-audio-settings@1") return { gains: { ...DEFAULTS.gains, ...raw.gains }, duck: typeof raw.duck === "number" ? raw.duck : DEFAULTS.duck, music: raw.music || null, muted: Array.isArray(raw.muted) ? raw.muted : [] };
  } catch { /* none saved yet */ }
  return { gains: { ...DEFAULTS.gains }, duck: DEFAULTS.duck, music: null, muted: [] };
}

/** @param {unknown} v @param {number} lo @param {number} hi */
const inRange = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/**
 * Checks the settings the person sent and saves them. Nothing is written when a field is wrong.
 * @param {string} protoDir @param {any} raw { gains, duck, music, muted } @param {string[]} sceneIds the scenes of the video
 * @returns {AudioSettings}
 */
function saveSettings(protoDir, raw, sceneIds) {
  /** @type {{ path: string, message: string }[]} */ const errors = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new AudioSettingsError("settings_invalid", "Os ajustes de áudio devem ser um objeto.", [{ path: "settings", message: "deve ser um objeto" }]);
  const gains = raw.gains && typeof raw.gains === "object" ? raw.gains : {};
  for (const kind of /** @type {const} */ (["voice", "sfx", "music"])) {
    const [lo, hi] = LIMITS[kind];
    if (gains[kind] !== undefined && !inRange(gains[kind], lo, hi)) errors.push({ path: `gains.${kind}`, message: `deve ser um número de ${lo} a ${hi} dB` });
  }
  if (raw.duck !== undefined && !inRange(raw.duck, LIMITS.duck[0], LIMITS.duck[1])) errors.push({ path: "duck", message: `deve ser um número de ${LIMITS.duck[0]} a ${LIMITS.duck[1]} dB` });
  if (raw.muted !== undefined && !(Array.isArray(raw.muted) && raw.muted.every((/** @type {unknown} */ id) => typeof id === "string" && sceneIds.includes(id)))) errors.push({ path: "muted", message: "deve listar cenas que existem no vídeo" });
  let music = null;
  if (raw.music !== undefined && raw.music !== null) {
    const checked = validateMusic({ file: raw.music.file, licence: raw.music.licence });
    if (checked.ok) music = { file: checked.music.file, licence: checked.music.licence };
    else errors.push(.../** @type {any} */ (checked).errors);
  }
  if (errors.length) throw new AudioSettingsError("settings_invalid", `${errors[0].path}: ${errors[0].message}`, errors);
  const before = readSettings(protoDir);
  /** @type {AudioSettings} */
  const next = {
    gains: { voice: gains.voice ?? before.gains.voice, sfx: gains.sfx ?? before.gains.sfx, music: gains.music ?? before.gains.music },
    duck: raw.duck ?? before.duck, music: raw.music === undefined ? before.music : music, muted: raw.muted ?? before.muted,
  };
  const file = path.join(protoDir, FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ schema: "video-audio-settings@1", ...next }, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, file);
  return next;
}

/** @returns {{ files: string[], problem: string | null }} the WAV files the person can pick (names only, never paths) */
function listMusicFiles() {
  const dir = musicDirOf();
  if (insideRepository(dir)) return { files: [], problem: "A pasta de músicas está dentro do repositório. Defina HARNESS_MUSIC_DIR para uma pasta sua." };
  try {
    return { files: fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && ALLOWED_EXTENSIONS.includes(path.extname(e.name).toLowerCase())).map((e) => e.name).sort(), problem: null };
  } catch { return { files: [], problem: "A pasta de músicas não existe. Crie-a e ponha ali arquivos WAV seus." }; }
}

module.exports = { readSettings, saveSettings, listMusicFiles, AudioSettingsError, LIMITS, DEFAULTS };
