// @ts-check
"use strict";
/**
 * Publishing destinations (EP-28.01): the format and the suggested length of a video for each one. The numbers are
 * suggestions, not platform rules: platforms change them, so `checkedAt` stays null until someone confirms them
 * against the platform's own page. A duration outside the range is a warning, never a block.
 */

/** @typedef {{ id: string, label: string, size: { w: number, h: number }, fps: 24 | 30 | 60, minSeconds: number, maxSeconds: number, checkedAt: string | null }} Target */

/** @type {Target[]} */
const TARGETS = [
  { id: "reels", label: "Instagram Reels", size: { w: 1080, h: 1920 }, fps: 30, minSeconds: 15, maxSeconds: 60, checkedAt: null },
  { id: "tiktok", label: "TikTok", size: { w: 1080, h: 1920 }, fps: 30, minSeconds: 15, maxSeconds: 60, checkedAt: null },
  { id: "shorts", label: "YouTube Shorts", size: { w: 1080, h: 1920 }, fps: 30, minSeconds: 15, maxSeconds: 60, checkedAt: null },
  { id: "youtube", label: "YouTube", size: { w: 1920, h: 1080 }, fps: 30, minSeconds: 300, maxSeconds: 900, checkedAt: null },
];

const DEFAULT_TARGET = "reels";

/** @param {string | undefined} id @returns {Target | null} null for an unknown id; no id means the default */
function targetFor(id) {
  const wanted = id ?? DEFAULT_TARGET;
  return TARGETS.find((t) => t.id === wanted) ?? null;
}

/** @param {{ w: number, h: number }} size */
const isVertical = (size) => size.h > size.w;

/**
 * Warning when the finished video is shorter or longer than the destination suggests.
 * @param {Target} target @param {number} outputMs @returns {{ code: string, message: string } | null}
 */
function durationWarning(target, outputMs) {
  const seconds = outputMs / 1000;
  if (seconds >= target.minSeconds && seconds <= target.maxSeconds) return null;
  const range = `${target.minSeconds} a ${target.maxSeconds} s`;
  const kind = seconds < target.minSeconds ? "curto" : "longo";
  return { code: "duration_outside_target", message: `O video tem ${Math.round(seconds)} s, ${kind} para ${target.label} (sugestao: ${range}). Confira o limite atual da plataforma.` };
}

module.exports = { TARGETS, DEFAULT_TARGET, targetFor, isVertical, durationWarning };
