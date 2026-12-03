// @ts-check
"use strict";
/**
 * chip: a dark rounded card with a small label, a title and an optional mono command; slides in from the top (EP-30.03).
 * props: label (default "SKILL"), title, command (optional), slot (default top).
 */
const { esc, px, cardColors, font, at, track, inSlot, reqText, optText } = require("./common");

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const title = reqText(props, "title", 60);
  const label = optText(props, "label", 16, "SKILL");
  const command = props.command === undefined ? "" : reqText(props, "command", 80);
  const c = cardColors(ctx);
  const small = ctx.profile.textScale.small;
  const cmd = command
    ? `<div style="margin-top:${px(ctx, 6)}px;font-family:${font(ctx, "mono")};font-size:${px(ctx, small * 0.62)}px;color:${c.text};opacity:0.8;word-break:break-all;">${esc(command)}</div>`
    : "";
  const card = `<div data-pid="${ctx.prefix}-card" style="box-sizing:border-box;width:100%;background:${c.color};color:${c.text};border-radius:${px(ctx, 30)}px;padding:${px(ctx, 30)}px ${px(ctx, 36)}px;">`
    + `<div style="font-family:${font(ctx, "body")};font-weight:800;font-size:${px(ctx, small * 0.5)}px;letter-spacing:0.14em;color:${c.accent};">${esc(label)}</div>`
    + `<div style="margin-top:${px(ctx, 8)}px;font-family:${font(ctx, "display")};font-weight:700;font-size:${px(ctx, small * 1.35)}px;line-height:1.1;overflow-wrap:anywhere;">${esc(title)}</div>${cmd}</div>`;
  const tracks = [track(`${ctx.prefix}-card`, [
    { t: at(ctx, 0), props: { opacity: 0, transform: `translateY(-${px(ctx, 40)}px)` } },
    { t: at(ctx, 400), props: { opacity: 1, transform: "translateY(0px)" }, ease: "ease-out" },
  ])];
  return { html: inSlot(ctx, props.slot, "top", card), tracks, minDuration: 600 };
}

module.exports = { render };
