// @ts-check
"use strict";
/**
 * step-number: a large serif numeral with a small label ("PASSO") that pops in (EP-30.03).
 * props: number (up to 4 characters, for example "01"), label (default "PASSO"), slot (default top).
 */
const { esc, px, sceneColors, font, at, track, inSlot, reqText } = require("./common");

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const raw = typeof props.number === "number" ? String(props.number).padStart(2, "0") : props.number;
  const number = reqText({ number: raw }, "number", 4);
  const label = props.label === undefined ? "PASSO" : reqText(props, "label", 12);
  const c = sceneColors(ctx);
  const numeral = `<div data-pid="${ctx.prefix}-num" style="font-family:${font(ctx, "display")};font-weight:700;font-size:${px(ctx, ctx.profile.textScale.large * 1.5)}px;line-height:1;color:${c.text};transform-origin:left center;">${esc(number)}</div>`;
  const tag = `<div data-pid="${ctx.prefix}-label" style="font-family:${font(ctx, "body")};font-weight:800;font-size:${px(ctx, ctx.profile.textScale.small * 0.55)}px;letter-spacing:0.18em;color:${c.accent};padding-top:${px(ctx, 14)}px;">${esc(label)}</div>`;
  const html = inSlot(ctx, props.slot, "top", `<div style="display:flex;align-items:flex-start;gap:${px(ctx, 18)}px;">${numeral}${tag}</div>`);
  const tracks = [
    track(`${ctx.prefix}-num`, [
      { t: at(ctx, 0), props: { opacity: 0, transform: "scale(0.6)" } },
      { t: at(ctx, 450), props: { opacity: 1, transform: "scale(1)" }, ease: "cubic-bezier(0.2, 0.9, 0.3, 1)" },
    ]),
    track(`${ctx.prefix}-label`, [
      { t: at(ctx, 200), props: { opacity: 0 } },
      { t: at(ctx, 500), props: { opacity: 1 }, ease: "ease-out" },
    ]),
  ];
  return { html, tracks, minDuration: 700 };
}

module.exports = { render };
