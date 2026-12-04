// @ts-check
"use strict";
/**
 * Layout templates of video-scenes@2 (EP-30.17, motion design 4.2), for the 9:16 frame. A template is data: an ordered
 * list of slots stacked from the top of the text zone (gap before each slot, in px at 1080 wide) and the background
 * art of the scene. The first five reproduce the approved F3 prototype (docs/features/video-do-zero/motion-2/prototipo);
 * the others are generic stacks built from the same slots.
 *
 * Slot fields: gap (px above), align (left, center, right), size [min, max] font px for text blocks, lines (max lines),
 * width (fixed px; otherwise the full text zone), row (true: shares the row of the previous slot).
 * Art: dots, grid, diagonal, rings, rays and blobs; blob tone warm (accent of bg-a), deep (bg-c) or shade (bg-a).
 */

/** @typedef {{ gap?: number, align?: "left" | "center" | "right", size?: number[], lines?: number, width?: number, row?: boolean }} Slot */
/** @typedef {{ x: number, y: number, d: number, h?: number, tone: "warm" | "deep" | "shade", alpha: number, move: number[] }} Blob */
/** @typedef {{ layers: string[], blobs: Blob[], rings?: { around?: string, dy?: number, cx?: number, cy?: number, r: number }, rays?: { around: string }, scroll?: number }} Art */
/** @typedef {{ slots: Record<string, Slot>, art: Art, camera?: { drift: number, rise: number }, valign?: "center" }} Template */

/** @type {Record<string, Template>} */
const TEMPLATES = {
  "kinetic-question": {
    slots: {
      lead: { gap: 16, align: "left", size: [96, 118], lines: 2 },
      sub: { gap: 17, align: "left", size: [56, 66], lines: 1 },
      focus: { gap: 46, align: "center", width: 500 },
      key: { gap: 28, align: "center", size: [110, 136] },
    },
    art: {
      layers: ["dots", "rings", "blobs"],
      blobs: [
        { x: -260, y: 980, d: 820, tone: "warm", alpha: 0.38, move: [160, -120, 1.2] },
        { x: 640, y: 120, d: 620, tone: "deep", alpha: 0.42, move: [-140, 90, 1.1] },
      ],
      rings: { around: "focus", r: 330, dy: 50 },
    },
    camera: { drift: 0.06, rise: -24 },
  },
  "prompt-demo": {
    slots: {
      lead: { gap: 16, align: "left", size: [80, 96], lines: 2 },
      key: { gap: 2, align: "left", size: [120, 168] },
      card: { gap: 52, align: "center" },
    },
    art: {
      layers: ["diagonal", "blobs"],
      blobs: [
        { x: 520, y: -180, d: 760, tone: "warm", alpha: 0.45, move: [-160, 120, 1.15] },
        { x: -300, y: 1220, d: 900, tone: "deep", alpha: 0.28, move: [180, -140, 1.1] },
      ],
    },
    camera: { drift: 0.03, rise: -10 },
  },
  "counter-bar": {
    slots: {
      lead: { gap: 16, align: "left", size: [72, 86], lines: 3 },
      focus: { gap: 4, align: "left" },
      bar: { gap: 30, align: "left" },
      "compare-left": { gap: 28, align: "left", size: [48, 56], lines: 1 },
      "compare-right": { row: true, align: "right", size: [48, 56], lines: 1 },
      strip: { gap: 54, align: "left" },
      label: { gap: 32, align: "left", size: [44, 46] },
    },
    art: {
      layers: ["grid", "blobs"],
      blobs: [{ x: 420, y: 380, d: 900, tone: "shade", alpha: 0.3, move: [-220, 160, 1.2] }],
      scroll: -270,
    },
    camera: { drift: 0.06, rise: -20 },
  },
  "approve-card": {
    slots: {
      lead: { gap: 16, align: "left", size: [88, 100], lines: 2 },
      key: { gap: 0, align: "left", size: [120, 170] },
      card: { gap: 60, align: "center", width: 840 },
      caption: { gap: 56, align: "left", size: [56, 62], lines: 1 },
      bar: { gap: 26, align: "left" },
      meta: { gap: 20, align: "left", size: [44, 44], lines: 1 },
    },
    art: {
      layers: ["dots", "rings", "blobs"],
      blobs: [
        { x: -240, y: 520, d: 760, tone: "warm", alpha: 0.4, move: [200, -120, 1.2] },
        { x: 600, y: 1180, d: 700, tone: "deep", alpha: 0.3, move: [-180, -160, 1.15] },
      ],
      rings: { cx: 880, cy: 440, r: 300 },
    },
    camera: { drift: 0.05, rise: -20 },
  },
  "comment-cta": {
    slots: {
      lead: { gap: 70, align: "left", size: [120, 156], lines: 1 },
      focus: { gap: 58, align: "center" },
      sub: { gap: 52, align: "left", size: [56, 66], lines: 1 },
      reward: { gap: 20, align: "left", size: [64, 80] },
    },
    art: {
      layers: ["dots", "rays", "blobs"],
      blobs: [
        { x: 140, y: 380, d: 800, h: 620, tone: "warm", alpha: 0.4, move: [60, 80, 1.25] },
        { x: -200, y: 1300, d: 700, tone: "deep", alpha: 0.4, move: [200, -160, 1.15] },
      ],
      rays: { around: "focus" },
    },
    camera: { drift: 0.07, rise: -30 },
  },
  "headline-center": {
    slots: {
      label: { gap: 120, align: "center", size: [44, 48] },
      lead: { gap: 40, align: "center", size: [96, 120], lines: 3 },
      key: { gap: 16, align: "center", size: [110, 150] },
      sub: { gap: 40, align: "center", size: [56, 64], lines: 2 },
    },
    art: { layers: ["dots", "blobs"], blobs: [{ x: 300, y: 500, d: 800, tone: "warm", alpha: 0.35, move: [-120, 100, 1.15] }] },
  },
  "stat-hero": {
    slots: {
      lead: { gap: 40, align: "left", size: [80, 100], lines: 2 },
      focus: { gap: 20, align: "left" },
      bar: { gap: 30, align: "left" },
      sub: { gap: 40, align: "left", size: [56, 64], lines: 2 },
    },
    art: { layers: ["grid", "blobs"], blobs: [{ x: 400, y: 400, d: 860, tone: "shade", alpha: 0.3, move: [-160, 120, 1.15] }], scroll: -200 },
  },
  "card-center": {
    slots: {
      lead: { gap: 40, align: "left", size: [80, 100], lines: 2 },
      key: { gap: 0, align: "left", size: [110, 150] },
      card: { gap: 60, align: "center" },
      label: { gap: 40, align: "left", size: [44, 48] },
    },
    art: { layers: ["diagonal", "blobs"], blobs: [{ x: 500, y: -100, d: 760, tone: "warm", alpha: 0.4, move: [-140, 100, 1.15] }] },
  },
  illustrated: {
    valign: "center",
    slots: {
      badge: { gap: 0, align: "center" },
      label: { gap: 10, align: "center", size: [44, 48] },
      lead: { gap: 20, align: "center", size: [80, 104], lines: 4 },
      key: { gap: 8, align: "center", size: [100, 130] },
      window: { gap: 44, align: "center" },
      flow: { gap: 44, align: "center" },
      list: { gap: 44, align: "center" },
    },
    art: { layers: ["dots", "blobs"], blobs: [{ x: 420, y: 900, d: 820, tone: "shade", alpha: 0.18, move: [-120, 100, 1.15] }] },
  },
  "cta-bottom": {
    slots: {
      lead: { gap: 120, align: "left", size: [110, 140], lines: 2 },
      focus: { gap: 60, align: "center" },
      reward: { gap: 40, align: "left", size: [64, 80] },
    },
    art: { layers: ["dots", "rays", "blobs"], blobs: [{ x: 100, y: 500, d: 800, tone: "warm", alpha: 0.4, move: [80, 60, 1.2] }], rays: { around: "focus" } },
  },
};

/** The layout of scenes upgraded from video-scenes@1: the three fixed bands of the first blocks. */
const LEGACY_LAYOUT = "legacy-bands";

module.exports = { TEMPLATES, LEGACY_LAYOUT };
