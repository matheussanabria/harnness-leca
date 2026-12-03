// @ts-check
"use strict";
/**
 * comment-field (video-scenes@2): a large comment field where the approved keyword types itself in bold monospace,
 * followed by a blinking caret, then the field glows and breathes until the end of the scene (the call to action).
 * props: icon (allowlisted, default comment).
 */
const { box } = require("../video-layouts/type");
const { faceCss, at, esc, icon, iconProp, cardTone } = require("./v2-common");

const HEIGHT = 300;
const PER_CHAR = 85;

/** @param {any} input */
function shape(input) {
  const room = input.w - 190 - 80;
  const size = Math.max(64, Math.min(150, Math.floor(room / (input.text.length * 0.6))));
  return { size, lineH: Math.round(size * 1.12) };
}

/** @param {any} input */
const measure = (input) => ({ w: input.w, h: HEIGHT });

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx } = input;
  const card = cardTone(ctx);
  const ic = iconProp(input.props) || "comment";
  const chars = input.text.length;
  const top = Math.round((HEIGHT - s.lineH) / 2);
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at({ ...r, h: HEIGHT })}border-radius:${HEIGHT / 2}px;background:${card.color};border:6px solid ${card.border === "transparent" ? card.accent : card.border};">`
    + `${icon(ic, `position:absolute;left:70px;top:${Math.round(HEIGHT / 2 - 46)}px;font-size:80px;color:${card.text};opacity:.55;`)}`
    + `<div style="position:absolute;left:190px;top:${top}px;${faceCss(ctx, "mono-bold")}font-size:${s.size}px;line-height:${s.lineH}px;color:${card.accent};white-space:nowrap;">`
    + `<span data-pid="${p}-w" style="display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:top;width:0ch;">${esc(input.text)}</span>`
    + `<span data-pid="${p}-k" style="display:inline-block;width:10px;height:${s.size}px;margin:${Math.round((s.lineH - s.size) / 2)}px 0 0 6px;background:${card.text};vertical-align:top;"></span></div></div>`;
  const typeEnd = 500 + chars * PER_CHAR;
  return {
    html,
    boxes: [box(`${p}-w`, input.text, "body", s.size, { x: r.x + 190, y: r.y + top, w: Math.ceil(chars * s.size * 0.6), h: s.lineH })],
    units: { whole: [p], lines: [p], words: [p] },
    entryParams: { "pop-overshoot": { from: 0.8, dur: 520 } },
    beats: [
      { at: 500, recipe: "type-chars", targets: [`${p}-w`], params: { chars, perChar: PER_CHAR } },
      { at: typeEnd, recipe: "blink", targets: [`${p}-k`], params: { period: 450 }, until: input.remaining, hold: true },
      { at: typeEnd, recipe: "glow-pulse", targets: [p], params: { color: card.accent, period: 750 }, until: input.remaining, hold: true },
    ],
    emphasis: [p],
    peak: 1.02, // almost as wide as the frame: a larger pulse would leave it
    impact: typeEnd,
    settle: 450,
  };
}

module.exports = { text: "screen", entries: ["pop-overshoot", "fade-up"], natural: () => "pop-overshoot", actions: ["type-chars"], measure, render };
