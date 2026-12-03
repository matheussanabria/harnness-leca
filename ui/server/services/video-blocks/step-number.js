// @ts-check
"use strict";
/**
 * step-number: a large serif numeral with a small label ("PASSO") that pops in with an overshoot (EP-30.03).
 * props: number (up to 4 characters, for example "01"), label (default "PASSO"), slot (default top).
 * The label sits at the absolute floor (EP-30.15).
 */
const { esc, px, sceneColors, font, at, track, compose, slotWidth, fontPx, textBox, reqText } = require("./common");

const OVERSHOOT = "cubic-bezier(0.34, 1.56, 0.64, 1)";

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const raw = typeof props.number === "number" ? String(props.number).padStart(2, "0") : props.number;
  const number = reqText({ number: raw }, "number", 4);
  const label = props.label === undefined ? "PASSO" : reqText(props, "label", 12);
  const c = sceneColors(ctx);
  const sNum = fontPx(ctx, ctx.profile.textScale.large * 1.5, "caption");
  const sLabel = fontPx(ctx, ctx.profile.textScale.small * 0.55, "label");
  const numeral = `<div data-pid="${ctx.prefix}-num" style="font-family:${font(ctx, "display")};font-weight:700;font-size:${sNum}px;line-height:1;color:${c.text};transform-origin:left center;">${esc(number)}</div>`;
  const tag = `<div data-pid="${ctx.prefix}-label" style="font-family:${font(ctx, "body")};font-weight:800;font-size:${sLabel}px;letter-spacing:0.18em;color:${c.accent};padding-top:${px(ctx, 14)}px;">${esc(label)}</div>`;
  const inner = `<div style="display:flex;align-items:flex-start;gap:${px(ctx, 18)}px;">${numeral}${tag}</div>`;
  const tracks = [
    track(`${ctx.prefix}-num`, [
      { t: at(ctx, 0), props: { opacity: 0, transform: "scale(0.6)" } },
      { t: at(ctx, 450), props: { opacity: 1, transform: "scale(1)" }, ease: OVERSHOOT },
    ]),
    track(`${ctx.prefix}-label`, [
      { t: at(ctx, 200), props: { opacity: 0 } },
      { t: at(ctx, 500), props: { opacity: 1 }, ease: "ease-out" },
    ]),
  ];
  const width = slotWidth(ctx, props.slot, "top");
  const num = textBox(ctx, { pid: `${ctx.prefix}-num`, text: number, size: sNum, kind: "caption", family: "display", width, lh: 1 });
  const tagBox = textBox(ctx, { pid: `${ctx.prefix}-label`, text: label, size: sLabel, kind: "label", family: "body", width, spacing: 0.18 });
  const gap = px(ctx, 18);
  const padTop = px(ctx, 14);
  // The numeral and the label sit side by side: place them as one row, then give the label its own box.
  const row = { ...num, w: Math.min(width, num.w + gap + tagBox.w), h: Math.max(num.h, tagBox.h + padTop) };
  const out = compose(ctx, props, "top", inner, { tracks, items: [row], minDuration: 700 });
  const placed = out.boxes[0];
  out.boxes = [
    { ...placed, w: num.w, h: num.h },
    { pid: tagBox.pid, kind: tagBox.kind, fontPx: tagBox.fontPx, text: label, x: placed.x + num.w + gap, y: placed.y + padTop, w: tagBox.w, h: tagBox.h },
  ];
  return out;
}

module.exports = { render };
