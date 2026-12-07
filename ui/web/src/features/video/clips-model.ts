// Pure rules of manual clip marking (EP-28.04): snapping to words, warnings, nudges and the suggested-clip actions.
import { TARGETS } from "./model.ts";

export interface Word {
  text: string;
  startMs: number;
  endMs: number;
}

/** What the AI said about a suggested clip (EP-28.03). The score is the AI's own, not a promise of reach. */
export interface Suggestion {
  title?: string;
  hook: string;
  reason: string;
  score: number;
  engine: string;
  model: string;
  /** Names the speech cites (EP-35.02). */
  entities?: Entity[];
  /** Series of a dense moment (EP-35.01): the parts and the horizontal clip share `seriesId`. */
  seriesId?: string;
  part?: number;
  parts?: number;
  partsLeftOut?: number;
}

export interface Entity {
  name: string;
  type: "pessoa" | "regiao" | "simbolo" | "conceito";
}

/** One output of a clip (EP-37.03): the destination and, for a vertical one, where the 9:16 frame sits (0 left to 1 right). */
export interface Destination {
  target: string;
  cropX?: number;
  /** Frame positions over the clip (EP-37.05): from `atMs`, counted from the clip start, the frame sits at `x`. */
  cropKeys?: { atMs: number; x: number }[];
  /** Vertical picture (EP-37.06): `frame` crops a 9:16 frame (default), `fit` shows the whole picture with bars. */
  layout?: "frame" | "fit";
  /** Share of the picture width that shows (EP-37.07), from 0.32 (full 9:16 frame) to 1 (whole width). Not with `layout`. */
  view?: number;
  /** Small facecam window over the video (EP-37.06). */
  facecam?: Facecam;
}

/** Where the facecam is on the picture (fractions 0 to 1) and how the window shows in the vertical video. */
export interface Facecam {
  x: number;
  y: number;
  w: number;
  h: number;
  corner?: "tr" | "tl" | "br" | "bl";
  size?: number;
  shape?: "rect" | "rounded" | "circle";
  borderWidth?: number;
  borderColor?: string;
}

export interface Clip {
  id: string;
  origin: "manual" | "suggested";
  state: "pending" | "accepted";
  startMs: number;
  endMs: number;
  target: string;
  title: string;
  /** Every output of the clip, the first being `target`; absent on clips made before EP-37.03 (one output). */
  destinations?: Destination[];
  /** Only on `origin: "suggested"` items written by the suggestion job. */
  suggestion?: Suggestion;
}

/** Contract `video-clips@1`. */
export interface ClipsDoc {
  schema: "video-clips@1";
  source: string | null;
  rev: number;
  items: Clip[];
}

export type Edge = "start" | "end";
export interface Snap {
  /** Resulting time in ms (a whole number). */
  ms: number;
  /** Index of the word it snapped to; null when no word was near and the player time was kept. */
  index: number | null;
}
export interface ClipWarning {
  code: "too_long" | "too_short" | "overlap";
  message: string;
  otherId?: string;
}

export const MIN_CLIP_MS = 1000;
export const MAX_TITLE = 120;
export const MAX_ITEMS = 200;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** "1:02:10,6" for 3730600. */
export function stamp(ms: number): string {
  const tenths = Math.floor(ms / 100) % 10;
  const total = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${Math.floor(total / 3600)}:${two(Math.floor((total % 3600) / 60))}:${two(total % 60)},${tenths}`;
}

/** "39,0 s" for 39000. */
export function secondsText(ms: number): string {
  return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

/**
 * A mark at `ms` snaps to the nearest word edge (start edge for a start, end edge for an end) with the margin
 * applied outwards. A word that contains `ms` wins. With no word within `toleranceMs` the player time is kept.
 */
export function snapToWords(
  ms: number,
  words: readonly Word[],
  marginMs: number,
  toleranceMs = 1000,
  edge: Edge = "start",
): Snap {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < words.length; i++) {
    const w = words[i] as Word;
    const inside = ms >= w.startMs && ms <= w.endMs;
    const distance = inside ? 0 : Math.abs((edge === "start" ? w.startMs : w.endMs) - ms);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  if (best < 0 || bestDistance > toleranceMs) return { ms: Math.round(ms), index: null };
  const word = words[best] as Word;
  const snapped = edge === "start" ? word.startMs - marginMs : word.endMs + marginMs;
  return { ms: Math.max(0, Math.round(snapped)), index: best };
}

/** A clip from the first word to the last one of a selection (either order), with the margin. Null for a bad index. */
export function clipFromWords(
  i: number,
  j: number,
  words: readonly Word[],
  marginMs: number,
  totalMs = Number.POSITIVE_INFINITY,
): { startMs: number; endMs: number } | null {
  const first = words[Math.min(i, j)];
  const last = words[Math.max(i, j)];
  if (!first || !last) return null;
  return {
    startMs: Math.max(0, Math.round(first.startMs - marginMs)),
    endMs: Math.min(totalMs, Math.round(last.endMs + marginMs)),
  };
}

/** Warnings of a clip: outside the destination range and overlap with others. They never block anything. */
export function clipWarnings(clip: Clip, target: string, others: readonly Clip[]): ClipWarning[] {
  const out: ClipWarning[] = [];
  const range = TARGETS.find((t) => t.id === target);
  const seconds = (clip.endMs - clip.startMs) / 1000;
  if (range && seconds > range.maxSeconds) {
    out.push({
      code: "too_long",
      message: `Passa do limite de ${range.short}: ${secondsText(clip.endMs - clip.startMs)} de ${range.maxSeconds} s. Ajuste o fim ou troque o destino.`,
    });
  }
  if (range && seconds < range.minSeconds) {
    out.push({
      code: "too_short",
      message: `Curto para ${range.short}: ${secondsText(clip.endMs - clip.startMs)}; o mínimo sugerido é ${range.minSeconds} s.`,
    });
  }
  for (const other of others) {
    if (other.id !== clip.id && clip.startMs < other.endMs && other.startMs < clip.endMs) {
      out.push({
        code: "overlap",
        message: `Sobrepõe “${other.title || stamp(other.startMs)}” (permitido, mas confira).`,
        otherId: other.id,
      });
    }
  }
  return out;
}

/** Zoom levels of the timeline; `Infinity` is the whole recording. */
export const ZOOM_LEVELS = [
  { label: "Tudo", ms: Number.POSITIVE_INFINITY },
  { label: "30 min", ms: 30 * 60_000 },
  { label: "10 min", ms: 10 * 60_000 },
  { label: "2 min", ms: 2 * 60_000 },
] as const;

/** Window of `levelMs` around `centerMs`, kept inside [0, totalMs]. */
export function zoomWindow(centerMs: number, levelMs: number, totalMs: number): { startMs: number; endMs: number } {
  const span = Math.min(levelMs, totalMs);
  const startMs = Math.round(clamp(centerMs - span / 2, 0, Math.max(0, totalMs - span)));
  return { startMs, endMs: Math.round(startMs + span) };
}

/** Accepts a suggested clip: it stays suggested in origin and becomes accepted in state. */
export function acceptSuggested(clips: readonly Clip[], id: string): Clip[] {
  return clips.map((c) => (c.id === id && c.origin === "suggested" ? { ...c, state: "accepted" } : c));
}

/** Drops a clip (discard a suggestion or remove a manual one). */
export function discardClip(clips: readonly Clip[], id: string): Clip[] {
  return clips.filter((c) => c.id !== id);
}

/** Moves one edge by `deltaMs`, inside [0, totalMs] and keeping at least one second of clip. */
export function nudge(clip: Clip, edge: Edge, deltaMs: number, totalMs: number): Clip {
  if (edge === "start") return { ...clip, startMs: clamp(clip.startMs + deltaMs, 0, clip.endMs - MIN_CLIP_MS) };
  return { ...clip, endMs: clamp(clip.endMs + deltaMs, clip.startMs + MIN_CLIP_MS, totalMs) };
}

/** Snaps one edge of a clip to the nearest word. Null when no word is within the tolerance. */
export function snapEdge(
  clip: Clip,
  edge: Edge,
  words: readonly Word[],
  marginMs: number,
  totalMs: number,
): Clip | null {
  const here = edge === "start" ? clip.startMs + marginMs : clip.endMs - marginMs;
  const snap = snapToWords(here, words, marginMs, 1000, edge);
  if (snap.index === null) return null;
  return nudge(clip, edge, Math.min(snap.ms, totalMs) - (edge === "start" ? clip.startMs : clip.endMs), totalMs);
}

/** Lowest free id "cN" of the list. */
export function nextId(clips: readonly Clip[]): string {
  const used = new Set(clips.map((c) => c.id));
  let n = clips.length + 1;
  while (used.has(`c${n}`)) n++;
  return `c${n}`;
}

/** A new manual clip with the default destination and title, or null when it is shorter than one second. */
export function newManualClip(clips: readonly Clip[], startMs: number, endMs: number, target = "reels"): Clip | null {
  if (endMs - startMs < MIN_CLIP_MS) return null;
  return {
    id: nextId(clips),
    origin: "manual",
    state: "accepted",
    startMs: Math.round(startMs),
    endMs: Math.round(endMs),
    target,
    title: `Recorte ${clips.length + 1}`,
  };
}

/** The list ordered by start time. */
export function sortClips(clips: readonly Clip[]): Clip[] {
  return [...clips].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
}
