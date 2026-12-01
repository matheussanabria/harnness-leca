// Pure helpers that prepare data for the clip marking screen (EP-28.04): timeline bars and transcript paragraphs.
import type { Word } from "./clips-model.ts";

export interface Overview {
  bucketMs: number;
  durationMs: number;
  /** Speech density per bucket (words or seconds of speech: only the shape matters). */
  speech: number[];
  /** Loudness per bucket, in dBFS (0 is the loudest, about -60 is silence). */
  dbfs: number[];
  /** Set while the transcription is unfinished (EP-28.11): speech covers `transcribedUntilMs` only. */
  partial?: boolean;
  transcribedUntilMs?: number;
}

export interface Bar {
  /** 0 to 1, relative to the loudest speech of the whole recording. */
  speech: number;
  /** 0 to 1. */
  loud: number;
  silent: boolean;
}

const FLOOR_DB = -60;

/** `count` bars for the window [startMs, endMs): the average of the buckets each bar covers. */
export function barsFor(overview: Overview, startMs: number, endMs: number, count: number): Bar[] {
  const { bucketMs, speech, dbfs } = overview;
  const top = Math.max(1, ...speech);
  const span = Math.max(1, endMs - startMs);
  return Array.from({ length: Math.max(1, count) }, (_, k) => {
    const from = Math.floor((startMs + (k / count) * span) / bucketMs);
    const to = Math.max(from + 1, Math.ceil((startMs + ((k + 1) / count) * span) / bucketMs));
    let s = 0;
    let d = 0;
    let n = 0;
    for (let b = from; b < to && b < speech.length; b++) {
      s += speech[b] ?? 0;
      d += dbfs[b] ?? FLOOR_DB;
      n++;
    }
    if (!n) return { speech: 0, loud: 0, silent: true };
    const loud = Math.max(0, Math.min(1, (d / n - FLOOR_DB) / -FLOOR_DB));
    return { speech: Math.min(1, s / n / top), loud, silent: s === 0 };
  });
}

/** Index of the first word that ends at or after `ms` (words are in time order). */
export function firstWordAt(words: readonly Word[], ms: number): number {
  let low = 0;
  let high = words.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if ((words[mid] as Word).endMs < ms) low = mid + 1;
    else high = mid;
  }
  return low;
}

export interface Paragraph {
  /** Index in `words` of its first word and one past its last. */
  from: number;
  to: number;
  /** Silence shown before the paragraph, when long enough to matter. */
  silence: { startMs: number; endMs: number } | null;
}

const PARAGRAPH_GAP_MS = 1500;
const SILENCE_NOTE_MS = 10_000;
const PARAGRAPH_WORDS = 40;

/** Splits words [from, to) into paragraphs at pauses (or every 40 words), flagging long silences. */
export function paragraphs(words: readonly Word[], from: number, to: number): Paragraph[] {
  const out: Paragraph[] = [];
  let start = from;
  for (let i = from + 1; i <= to; i++) {
    const prev = words[i - 1] as Word;
    const next = words[i];
    const gap = next ? next.startMs - prev.endMs : 0;
    if (i === to || gap >= PARAGRAPH_GAP_MS || i - start >= PARAGRAPH_WORDS) {
      const before = words[start - 1];
      const first = words[start] as Word;
      const quiet = before && first.startMs - before.endMs >= SILENCE_NOTE_MS;
      out.push({
        from: start,
        to: i,
        silence: quiet ? { startMs: (before as Word).endMs, endMs: first.startMs } : null,
      });
      start = i;
    }
  }
  return out;
}
