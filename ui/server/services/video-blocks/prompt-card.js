// @ts-check
"use strict";
/**
 * prompt-card (video-scenes@2): a dark app card where the approved screen text is typed in monospace, then a pointer
 * travels to the send button and presses it (press plus ripple). The press is the impact of the scene.
 * props: header (label up to 24 characters, default "novo vídeo"), icon (allowlisted, default wand-magic-sparkles).
 */
const { wrap, box } = require("../video-layouts/type");
const { faceCss, at, esc, icon, iconProp, label, cardTone, pointer, tip, rgba, BlockError } = require("./v2-common");

const PAD = 56;
const BUTTON = 120;
const PER_CHAR = 42;
const SIZE = 64;
const LINE_H = 84;

/** @param {any} input */
function shape(input) {
  const lines = wrap(input.text, SIZE, "mono", input.w - 2 * PAD - BUTTON - 50, { shortWords: false });
  if (lines.length > 3) throw new BlockError("screen", "text_too_long", "the prompt needs more than 3 lines in the card; use a shorter screen text");
  return { lines, h: 138 + lines.length * LINE_H + 94 };
}

/** @param {any} input */
function measure(input) {
  return { w: input.w, h: shape(input).h };
}

/** @param {any} input */
function render(input) {
  const s = shape(input);
  const { prefix: p, rect: r, ctx, props } = input;
  const card = cardTone(ctx);
  const header = label(props, "header", "novo vídeo");
  const ic = iconProp(props) || "wand-magic-sparkles";
  const btn = { x: r.w - BUTTON - 40, y: s.h - BUTTON - 40 };
  const typed = s.lines.map((line, k) => `<span data-pid="${p}-t${k}" style="display:inline-block;overflow:hidden;white-space:nowrap;vertical-align:top;width:0ch;${k === s.lines.length - 1 && s.lines.length > 1 ? `color:${card.accent};` : ""}">${esc(line)}</span>`).join("<br>");
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at({ ...r, h: s.h })}background:${card.color};color:${card.text};border:${card.border === "transparent" ? "0" : `4px solid ${card.border}`};border-radius:40px;box-shadow:0 40px 80px rgba(28,27,26,.28);">`
    + `<div style="position:absolute;left:${PAD}px;top:44px;${faceCss(ctx, "mono")}font-size:44px;line-height:56px;white-space:nowrap;color:${rgba(card.text, 0.62)};">${icon(ic, `color:${card.accent};`)}&nbsp; ${esc(header)}</div>`
    + `<div style="position:absolute;left:${PAD}px;top:138px;${faceCss(ctx, "mono")}font-size:${SIZE}px;line-height:${LINE_H}px;">${typed}</div>`
    + `<div data-pid="${p}-r" style="position:absolute;left:${btn.x}px;top:${btn.y}px;width:${BUTTON}px;height:${BUTTON}px;border-radius:50%;border:6px solid ${card.accent};opacity:0;"></div>`
    + `<div data-pid="${p}-b" style="position:absolute;left:${btn.x}px;top:${btn.y}px;width:${BUTTON}px;height:${BUTTON}px;border-radius:50%;background:${card.accent};color:${card.color};display:flex;align-items:center;justify-content:center;font-size:56px;">${icon("arrow-up")}</div>`
    + `${pointer(ctx, `${p}-c`)}</div>`;
  const beats = [];
  let t = 400;
  s.lines.forEach((line, k) => {
    beats.push({ at: t, recipe: "type-chars", targets: [`${p}-t${k}`], params: { chars: line.length, perChar: PER_CHAR } });
    t += line.length * PER_CHAR + 50;
  });
  const cursorAt = Math.max(500, t - 530);
  const target = [btn.x + BUTTON / 2, btn.y + BUTTON / 2];
  beats.push({ at: cursorAt, recipe: "cursor-click", targets: [`${p}-c`], params: { from: tip([r.w * 0.69, s.h + 400]), to: tip(target), travel: 560 } });
  beats.push({ at: cursorAt + 570, recipe: "press", targets: [`${p}-b`], params: {} });
  beats.push({ at: cursorAt + 650, recipe: "ripple", targets: [`${p}-r`], params: { dur: 650 } });
  const boxes = [box(`${p}-h`, header, "label", 44, { x: r.x + PAD, y: r.y + 44, w: Math.min(r.w - 2 * PAD, (header.length + 3) * 27), h: 56 })]
    .concat(s.lines.map((line, k) => box(`${p}-t${k}`, line, "body", SIZE, { x: r.x + PAD, y: r.y + 138 + k * LINE_H, w: Math.ceil(line.length * SIZE * 0.6), h: LINE_H })));
  return {
    html,
    boxes,
    units: { whole: [p], lines: [p], words: [p] },
    entryParams: { "fade-up": { distance: 140, dur: 560 } },
    beats,
    impact: cursorAt + 570,
    settle: 300,
  };
}

module.exports = { text: "screen", entries: ["fade-up", "pop-overshoot"], natural: () => "fade-up", actions: ["cursor-click", "type-chars"], measure, render };
