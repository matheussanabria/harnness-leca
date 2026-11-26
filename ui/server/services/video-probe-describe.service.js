// @ts-check
"use strict";
/**
 * Pure description of a media file from ffprobe's JSON (EP-27.03, ADR-021): size after rotation and pixel aspect,
 * frame rate and whether it varies, codecs, audio, and warnings. No I/O, so every rule is tested with plain objects.
 * Checked against real ffprobe 9.1 output on 2026-11-26 (rotated phone video, variable frame rate, 10 min file).
 */

const FPS_VARIABLE_TOLERANCE = 0.02;
const FRAME_COUNT_TOLERANCE = 0.05;
const ODD_START_SECONDS = 10;
const HDR_TRANSFERS = new Set(["smpte2084", "arib-std-b67"]);

/** @typedef {{ code: string, message: string }} Warning */

/** @param {unknown} value @returns {number | null} */
function parseRate(value) {
  const m = /^(\d+)\/(\d+)$/.exec(String(value || ""));
  if (!m || Number(m[2]) === 0) return null;
  const rate = Number(m[1]) / Number(m[2]);
  return rate > 0 ? rate : null;
}

/** Rotation in degrees (0, 90, 180 or 270) from the display matrix or the legacy rotate tag. @param {any} video */
function rotationOf(video) {
  const side = Array.isArray(video.side_data_list) ? video.side_data_list.find((/** @type {any} */ s) => Number.isFinite(Number(s.rotation))) : null;
  const raw = side ? Number(side.rotation) : Number(video.tags && video.tags.rotate);
  return Number.isFinite(raw) ? ((Math.round(raw) % 360) + 360) % 360 : 0;
}

/** Width multiplier for non-square pixels, 1 when square or unknown. @param {any} video */
function pixelAspect(video) {
  const m = /^(\d+):(\d+)$/.exec(String(video.sample_aspect_ratio || ""));
  return m && Number(m[1]) > 0 && Number(m[2]) > 0 ? Number(m[1]) / Number(m[2]) : 1;
}

/**
 * @param {any} raw JSON printed by `ffprobe -print_format json -show_format -show_streams`
 * @param {{ sizeBytes?: number }} [options]
 * @returns {{ ok: true, probe: Record<string, any>, warnings: Warning[] } | { ok: false, code: string, message: string }}
 */
function describeProbe(raw, options = {}) {
  const streams = raw && Array.isArray(raw.streams) ? raw.streams : [];
  const video = streams.find((/** @type {any} */ s) => s.codec_type === "video" && !(s.disposition && s.disposition.attached_pic));
  if (!video) return { ok: false, code: "no_video_stream", message: "O arquivo nao tem faixa de video." };
  const format = raw.format || {};
  const seconds = [format.duration, video.duration].map(Number).find((n) => Number.isFinite(n) && n > 0);
  if (seconds === undefined) return { ok: false, code: "no_duration", message: "Nao foi possivel descobrir a duracao do video." };

  const rotation = rotationOf(video);
  const storedWidth = Number(video.width) || 0;
  const storedHeight = Number(video.height) || 0;
  const displayStoredWidth = Math.round(storedWidth * pixelAspect(video));
  const swap = rotation === 90 || rotation === 270;
  const width = swap ? storedHeight : displayStoredWidth;
  const height = swap ? displayStoredWidth : storedHeight;

  const average = parseRate(video.avg_frame_rate);
  const nominal = parseRate(video.r_frame_rate);
  const fps = average || nominal || 0;
  const fpsVariable = Boolean(average && nominal && Math.abs(average - nominal) / nominal > FPS_VARIABLE_TOLERANCE);

  const audio = streams.find((/** @type {any} */ s) => s.codec_type === "audio");
  /** @type {Warning[]} */ const warnings = [];
  if (fpsVariable) warnings.push({ code: "variable_fps", message: `Frame rate variavel (media ${average && average.toFixed(2)} fps, nominal ${nominal && nominal.toFixed(2)} fps): o render deve normalizar para fps constante.` });
  if (!audio) warnings.push({ code: "no_audio", message: "O arquivo nao tem audio: nao ha o que transcrever." });
  const startTimes = [Number(format.start_time), Number(video.start_time)].filter(Number.isFinite);
  if (startTimes.some((t) => t < 0 || t > ODD_START_SECONDS)) warnings.push({ code: "odd_start_time", message: "O video comeca num tempo incomum; confira o resultado do corte." });
  const frames = Number(video.nb_frames);
  if (fps && Number.isFinite(frames) && frames > 0 && Math.abs(frames - seconds * fps) / (seconds * fps) > FRAME_COUNT_TOLERANCE && !fpsVariable) {
    warnings.push({ code: "frame_count_mismatch", message: `A contagem de quadros (${frames}) nao bate com a duracao e o fps.` });
  }
  if (HDR_TRANSFERS.has(String(video.color_transfer))) warnings.push({ code: "hdr_source", message: "Fonte em HDR: sem conversao de tom, as cores saem lavadas em video SDR." });
  if (pixelAspect(video) !== 1) warnings.push({ code: "non_square_pixels", message: "Pixels nao quadrados: a largura foi corrigida pela proporcao de pixel." });

  const probe = {
    schema: "video-probe@1",
    sizeBytes: Number.isFinite(options.sizeBytes) ? options.sizeBytes : Number(format.size) || null,
    durationMs: Math.round(seconds * 1000),
    width, height, storedWidth, storedHeight, rotation,
    fps: Math.round(fps * 1000) / 1000, fpsVariable,
    video: { codec: video.codec_name || null, pixFmt: video.pix_fmt || null, bitRate: Number(video.bit_rate) || null, frames: Number.isFinite(frames) ? frames : null },
    hasAudio: Boolean(audio),
    audio: audio ? { codec: audio.codec_name || null, sampleRate: Number(audio.sample_rate) || null, channels: Number(audio.channels) || null } : null,
    container: typeof format.format_name === "string" ? format.format_name : null,
  };
  return { ok: true, probe, warnings };
}

module.exports = { describeProbe, parseRate, rotationOf, FPS_VARIABLE_TOLERANCE };
