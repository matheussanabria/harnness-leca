// @ts-check
"use strict";
/**
 * prompt-typewriter: a card where a mono prompt is typed letter by letter, then up to 4 tags pop in below (EP-30.03).
 * Typing is a `width` track in `ch` units with step-end easing, so it needs no script. props: text, tags (list), slot (default center).
 * The prompt is set at 48 px (absolute floor 44) and the tags at the absolute floor (EP-30.15).
 */
const { BlockError, esc, px, sceneColors, cardColors, font, at, track, compose, slotWidth, fontPx, textBox, reqText, textList } = require("./common");

const OVERSHOOT = "cubic-bezier(0.34, 1.56, 0.64, 1)";

const LINE_CH = 30; // 30 mono characters at 48 px fill the 884 px inside the card padding
const MAX_LINES = 5;

/** Greedy word wrap into lines of at most LINE_CH characters; longer words are split. @param {string} text @returns {string[]} */
function wrap(text) {
  /** @type {string[]} */
  const lines = [];
  let line = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > LINE_CH) {
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, LINE_CH));
      word = word.slice(LINE_CH);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= LINE_CH) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const text = reqText(props, "text");
  const tags = textList(props, "tags", 4, 24);
  const lines = wrap(text);
  if (lines.length > MAX_LINES) throw new BlockError("props.text", "prop_too_long", `text needs ${lines.length} lines of ${LINE_CH} characters, the limit is ${MAX_LINES}`);
  const c = cardColors(ctx);
  const bg = sceneColors(ctx); // tags sit on the scene itself: inverse of the scene, so the pair keeps its contrast
  const sPrompt = fontPx(ctx, 48, "label");
  const sTag = fontPx(ctx, ctx.profile.textScale.small * 0.7, "label");
  const total = lines.reduce((n, l) => n + l.length, 0);
  const typeMs = Math.max(300, Math.min(Math.round(ctx.dur * 0.55), total * 45));
  const perChar = typeMs / total;
  const typeStart = 300;
  let cursor = typeStart;
  const tracks = [track(`${ctx.prefix}-card`, [
    { t: at(ctx, 0), props: { opacity: 0, transform: `translateY(${px(ctx, 24)}px)` } },
    { t: at(ctx, 350), props: { opacity: 1, transform: "translateY(0px)" }, ease: "ease-out" },
  ])];
  const rows = lines.map((line, i) => {
    const keys = Array.from({ length: line.length + 1 }, (_, k) => ({
      t: at(ctx, cursor + k * perChar), props: { width: `${k}ch` }, ...(k ? { ease: "step-end" } : {}),
    }));
    cursor += line.length * perChar;
    tracks.push(track(`${ctx.prefix}-l${i}`, keys));
    return `<div data-pid="${ctx.prefix}-l${i}" style="display:block;overflow:hidden;white-space:pre;">${esc(line)}</div>`;
  });
  const tagStart = Math.round(cursor) + 150;
  const chips = tags.map((tag, i) => {
    tracks.push(track(`${ctx.prefix}-t${i}`, [
      { t: at(ctx, tagStart + i * 160), props: { opacity: 0, transform: "scale(0.7)" } },
      { t: at(ctx, tagStart + i * 160 + 260), props: { opacity: 1, transform: "scale(1)" }, ease: OVERSHOOT },
    ]));
    return `<span data-pid="${ctx.prefix}-t${i}" style="display:inline-block;background:${bg.text};color:${bg.color};border-radius:${px(ctx, 40)}px;padding:${px(ctx, 8)}px ${px(ctx, 22)}px;font-family:${font(ctx, "body")};font-weight:800;font-size:${sTag}px;">${esc(tag)}</span>`;
  });
  const card = `<div data-pid="${ctx.prefix}-card" style="box-sizing:border-box;width:100%;background:${c.color};color:${c.text};border-radius:${px(ctx, 28)}px;padding:${px(ctx, 34)}px;font-family:${font(ctx, "mono")};font-size:${sPrompt}px;line-height:1.35;">${rows.join("")}</div>`
    + (chips.length ? `<div style="display:flex;flex-wrap:wrap;gap:${px(ctx, 14)}px;margin-top:${px(ctx, 24)}px;justify-content:center;">${chips.join("")}</div>` : "");
  const minDuration = tagStart + Math.max(0, tags.length - 1) * 160 + 260 + 300;
  const width = slotWidth(ctx, props.slot, "center");
  const items = [textBox(ctx, { pid: `${ctx.prefix}-card`, text: lines.join("\n"), size: sPrompt, kind: "label", family: "mono", width, lh: 1.35, padX: px(ctx, 34), padY: px(ctx, 34) })];
  // Tags wrap one per row in the worst case: an estimate of one row each, with the chip padding and gap in the line height.
  if (tags.length) items.push(textBox(ctx, { pid: `${ctx.prefix}-t0`, text: tags.join("\n"), size: sTag, kind: "label", family: "body", width, lh: 1.9, padX: px(ctx, 22), gap: px(ctx, 24) }));
  return compose(ctx, props, "center", card, { tracks, items, minDuration });
}

module.exports = { render, wrap, MAX_LINES };
