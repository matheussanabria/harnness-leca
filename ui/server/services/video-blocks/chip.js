// @ts-check
"use strict";
/**
 * chip: a dark rounded card with a small label, a title and an optional mono command; slides in from the top (EP-30.03).
 * props: label (default "SKILL"), title, command (optional), slot (default top).
 * Label and command sit at the absolute floor, the title at the body floor or above (EP-30.15).
 */
const { esc, px, cardColors, font, at, track, compose, slotWidth, fontPx, textBox, reqText, optText } = require("./common");

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const title = reqText(props, "title", 60);
  const label = optText(props, "label", 16, "SKILL");
  const command = props.command === undefined ? "" : reqText(props, "command", 80);
  const c = cardColors(ctx);
  const small = ctx.profile.textScale.small;
  const sLabel = fontPx(ctx, small * 0.5, "label");
  const sTitle = fontPx(ctx, small * 1.35, "body");
  const sCmd = fontPx(ctx, small * 0.62, "label");
  const cmd = command
    ? `<div style="margin-top:${px(ctx, 6)}px;font-family:${font(ctx, "mono")};font-size:${sCmd}px;color:${c.text};opacity:0.8;word-break:break-all;">${esc(command)}</div>`
    : "";
  const inner = `<div data-pid="${ctx.prefix}-card" style="box-sizing:border-box;width:100%;background:${c.color};color:${c.text};border-radius:${px(ctx, 30)}px;padding:${px(ctx, 30)}px ${px(ctx, 36)}px;">`
    + `<div style="font-family:${font(ctx, "body")};font-weight:800;font-size:${sLabel}px;letter-spacing:0.14em;color:${c.accent};">${esc(label)}</div>`
    + `<div style="margin-top:${px(ctx, 8)}px;font-family:${font(ctx, "display")};font-weight:700;font-size:${sTitle}px;line-height:1.1;overflow-wrap:anywhere;">${esc(title)}</div>${cmd}</div>`;
  const tracks = [track(`${ctx.prefix}-card`, [
    { t: at(ctx, 0), props: { opacity: 0, transform: `translateY(-${px(ctx, 40)}px)` } },
    { t: at(ctx, 400), props: { opacity: 1, transform: "translateY(0px)" }, ease: "ease-out" },
  ])];
  const width = slotWidth(ctx, props.slot, "top") - 2 * px(ctx, 36);
  const items = [
    textBox(ctx, { pid: `${ctx.prefix}-label`, text: label, size: sLabel, kind: "label", family: "body", width, spacing: 0.14 }),
    textBox(ctx, { pid: `${ctx.prefix}-title`, text: title, size: sTitle, kind: "body", family: "display", width, lh: 1.1, gap: px(ctx, 8) }),
  ];
  if (command) items.push(textBox(ctx, { pid: `${ctx.prefix}-cmd`, text: command, size: sCmd, kind: "label", family: "mono", width, gap: px(ctx, 6) }));
  return compose(ctx, props, "top", inner, { tracks, items, pad: px(ctx, 30), minDuration: 600 });
}

module.exports = { render };
