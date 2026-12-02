// Pure rules of the editor inside a clip card (EP-37.02 and EP-37.04): one open card, the zoom window of its strips,
// edges set from a pointer or a key, and the words of the clip.
import { type Clip, type Edge, MIN_CLIP_MS, type Word, zoomWindow } from "./clips-model.ts";
import { firstWordAt } from "./clips-view.ts";

export interface Win {
  startMs: number;
  endMs: number;
}

/** Width of the zoom strip of the editor. */
export const EDITOR_WINDOW_MS = 120_000;
/** Words shown around the clip so the person sees what comes before and after. */
export const TEXT_PAD_MS = 6_000;
export const MAX_TEXT_WORDS = 400;

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** Only one card is open at a time: opening another closes the first, opening the same one closes it. */
export function toggleOpen(openId: string | null, id: string): string | null {
  return openId === id ? null : id;
}

/** Time under a pointer on a strip that shows `win` (`rect` is the strip box). */
export function timeAt(clientX: number, rect: { left: number; width: number }, win: Win): number {
  if (rect.width <= 0) return win.startMs;
  const f = clamp((clientX - rect.left) / rect.width, 0, 1);
  return Math.round(win.startMs + f * (win.endMs - win.startMs));
}

/** One edge of the clip at `ms`, inside [0, totalMs] and keeping at least one second of clip. */
export function setEdge(clip: Clip, edge: Edge, ms: number, totalMs: number): Clip {
  if (edge === "start") return { ...clip, startMs: Math.round(clamp(ms, 0, clip.endMs - MIN_CLIP_MS)) };
  return { ...clip, endMs: Math.round(clamp(ms, clip.startMs + MIN_CLIP_MS, totalMs)) };
}

/** The window moved by `deltaMs`, with the same width and kept inside the recording. */
export function panWindow(win: Win, deltaMs: number, totalMs: number): Win {
  const span = win.endMs - win.startMs;
  const startMs = Math.round(clamp(win.startMs + deltaMs, 0, Math.max(0, totalMs - span)));
  return { startMs, endMs: startMs + span };
}

/** The window of the editor centred on the clip (a clip longer than the window shows its middle). */
export function windowOfClip(clip: Clip, totalMs: number, spanMs = EDITOR_WINDOW_MS): Win {
  return zoomWindow((clip.startMs + clip.endMs) / 2, spanMs, totalMs);
}

/** Half a window: what the "voltar" and "avancar" buttons move. */
export const halfWindow = (win: Win): number => Math.round((win.endMs - win.startMs) / 2);

/** What an arrow key moves a handle: 1 s, 10 s with Shift. Null for any other key. */
export function keyStep(key: string, shift: boolean): number | null {
  if (key === "ArrowLeft") return shift ? -10_000 : -1000;
  if (key === "ArrowRight") return shift ? 10_000 : 1000;
  return null;
}

export interface TextWord {
  word: Word;
  /** Position in the whole list, to find it again. */
  index: number;
  /** Inside the clip (highlighted) or only around it. */
  inside: boolean;
}

/** Words of the clip and `padMs` around it, at most `max` (the clip start is never cut). */
export function wordsAround(
  words: readonly Word[],
  clip: Pick<Clip, "startMs" | "endMs">,
  padMs = TEXT_PAD_MS,
  max = MAX_TEXT_WORDS,
): TextWord[] {
  const out: TextWord[] = [];
  for (let i = firstWordAt(words, clip.startMs - padMs); i < words.length && out.length < max; i++) {
    const word = words[i] as Word;
    if (word.startMs > clip.endMs + padMs) break;
    out.push({ word, index: i, inside: word.endMs >= clip.startMs && word.startMs <= clip.endMs });
  }
  return out;
}

/** The word being said at `timeMs`, or -1. */
export function wordAt(list: readonly TextWord[], timeMs: number): number {
  return list.findIndex((t) => timeMs >= t.word.startMs && timeMs < t.word.endMs);
}
