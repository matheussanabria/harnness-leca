// @ts-check
"use strict";
/**
 * Pure timeline math of the composition (EP-27.07, ADR-021). Cuts live on the frame grid of the OUTPUT video, so
 * picture, sound and captions agree to the frame. Ranges are half-open [from, to).
 */

/** @typedef {{ from: number, to: number }} Segment  frames of the source after it is resampled to the output fps */

/**
 * Kept segments in frames. Without `keep`, the whole source is one segment.
 * @param {{ from: number, to: number }[] | undefined} keep milliseconds on the source timeline
 * @param {number} fps @param {number} sourceMs
 * @returns {Segment[]}
 */
function snapSegments(keep, fps, sourceMs) {
  const last = Math.floor((sourceMs * fps) / 1000);
  const list = keep && keep.length ? keep : [{ from: 0, to: sourceMs }];
  return list
    .map((s) => ({ from: Math.min(last, Math.round((s.from * fps) / 1000)), to: Math.min(last, Math.round((s.to * fps) / 1000)) }))
    .filter((s) => s.to > s.from);
}

/** @param {Segment[]} segments */
const outputFrames = (segments) => segments.reduce((total, s) => total + s.to - s.from, 0);

/** @param {number} frames @param {number} fps whole milliseconds, never longer than the video */
const framesToMs = (frames, fps) => Math.floor((frames * 1000) / fps);

/**
 * Moves words from the source timeline to the output timeline. A word stays when its middle is inside a kept segment;
 * the part outside the segment is trimmed.
 * @param {{ text: string, startMs: number, endMs: number }[]} words
 * @param {Segment[]} segments @param {number} fps
 */
function remapWords(words, segments, fps) {
  const total = framesToMs(outputFrames(segments), fps);
  // Ordered by the middle, which decides the segment: a short word inside a long one is not skipped.
  words = [...words].sort((a, b) => a.startMs + a.endMs - (b.startMs + b.endMs));
  /** @type {{ text: string, startMs: number, endMs: number }[]} */ const out = [];
  let offset = 0;
  let next = 0;
  for (const segment of segments) {
    const from = (segment.from * 1000) / fps;
    const to = (segment.to * 1000) / fps;
    while (next < words.length && (words[next].startMs + words[next].endMs) / 2 < from) next += 1;
    for (let i = next; i < words.length && (words[i].startMs + words[i].endMs) / 2 < to; i += 1) {
      const startMs = Math.min(total - 1, Math.round(offset + Math.max(words[i].startMs, from) - from));
      const endMs = Math.min(total, Math.max(startMs + 1, Math.round(offset + Math.min(words[i].endMs, to) - from)));
      if (startMs >= 0) out.push({ text: words[i].text, startMs, endMs });
      next = i + 1;
    }
    offset += to - from;
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

module.exports = { snapSegments, outputFrames, framesToMs, remapWords };
