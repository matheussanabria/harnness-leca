// @ts-check
"use strict";
/**
 * Publishing destinations (EP-28.01): the format and the suggested length of a video for each one. The numbers are
 * suggestions, not platform rules: platforms change them, so `checkedAt` stays null until someone confirms them
 * against the platform's own page. A duration outside the range is a warning, never a block.
 * Reels and Shorts: up to 3 min per the user's research on 2026-11-30.
 */

/** @typedef {{ id: string, label: string, size: { w: number, h: number }, fps: 24 | 30 | 60, minSeconds: number, maxSeconds: number, checkedAt: string | null }} Target */

/** @type {Target[]} */
const TARGETS = [
  { id: "reels", label: "Instagram Reels", size: { w: 1080, h: 1920 }, fps: 30, minSeconds: 15, maxSeconds: 180, checkedAt: "2026-11-30" },
  { id: "tiktok", label: "TikTok", size: { w: 1080, h: 1920 }, fps: 30, minSeconds: 15, maxSeconds: 60, checkedAt: null },
  { id: "shorts", label: "YouTube Shorts", size: { w: 1080, h: 1920 }, fps: 30, minSeconds: 15, maxSeconds: 180, checkedAt: "2026-11-30" },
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

/** A length for people to read: seconds, or minutes from 3 min up when it is a whole number of minutes. */
const lengthText = (/** @type {number} */ s) => (s >= 180 && s % 60 === 0 ? `${s / 60} min` : `${s} s`);

/** @param {Target} target @returns {string} e.g. "15 s a 3 min" */
const targetRangeText = (target) => `${lengthText(target.minSeconds)} a ${lengthText(target.maxSeconds)}`;

/**
 * Warning when the finished video is shorter or longer than the destination suggests.
 * @param {Target} target @param {number} outputMs @returns {{ code: string, message: string } | null}
 */
function durationWarning(target, outputMs) {
  const seconds = outputMs / 1000;
  if (seconds >= target.minSeconds && seconds <= target.maxSeconds) return null;
  const kind = seconds < target.minSeconds ? "curto" : "longo";
  return { code: "duration_outside_target", message: `O video tem ${Math.round(seconds)} s, ${kind} para ${target.label} (sugestao: ${targetRangeText(target)}). Confira o limite atual da plataforma.` };
}

module.exports = { TARGETS, DEFAULT_TARGET, targetFor, isVertical, durationWarning };
