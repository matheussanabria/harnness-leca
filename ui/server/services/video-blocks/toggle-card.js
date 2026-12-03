// @ts-check
"use strict";
/**
 * toggle-card (video-scenes@2): a dark card with numbered placeholder rows and an approve switch; a pointer flips the
 * switch and a rotated stamp drops on the card. The flip is the impact of the scene. All its words are short labels.
 * props: header (up to 24 characters), rows (2 to 5, default 4), label (up to 24, default "Aprovar"),
 * stamp (up to 16, default "APROVADO").
 */
const { box } = require("../video-layouts/type");
const { faceCss, at, esc, label, int, cardTone, mix, pointer, tip, rgba } = require("./v2-common");

const ROW_H = 56;
const ROW_W = [0.71, 0.58, 0.76, 0.52, 0.64];

/** @param {any} input */
const height = (input) => 124 + int(input.props, "rows", 2, 5, 4) * ROW_H + 192;

/** @param {any} input */
const measure = (input) => ({ w: input.w, h: height(input) });

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx, props } = input;
  const card = cardTone(ctx);
  const light = ctx.profile.backgrounds["bg-b"];
  const header = label(props, "header", "roteiro");
  const text = label(props, "label", "Aprovar");
  const stamp = label(props, "stamp", "APROVADO", 16);
  const rows = int(props, "rows", 2, 5, 4);
  const h = height(input);
  const inner = r.w - 104;
  const off = mix(card.color, card.text, 0.2);
  const list = Array.from({ length: rows }, (_, k) => `<div style="display:flex;gap:24px;align-items:center;height:${ROW_H}px;">${String(k + 1).padStart(2, "0")}<i style="flex:0 0 ${Math.round(inner * ROW_W[k])}px;height:20px;border-radius:10px;background:${rgba(card.text, 0.22)};"></i></div>`).join("");
  const divider = 124 + rows * ROW_H + 32;
  const tog = { x: r.w - 252, y: divider + 26 };
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at({ ...r, h })}">`
    + `<div style="position:absolute;inset:0;background:${card.color};color:${card.text};border-radius:40px;box-shadow:0 40px 80px rgba(28,27,26,.28);"></div>`
    + `<div style="position:absolute;left:52px;top:44px;${faceCss(ctx, "mono")}font-size:44px;line-height:56px;white-space:nowrap;color:${card.text};opacity:.68;">${esc(header)}</div>`
    + `<div style="position:absolute;left:52px;top:124px;width:${inner}px;${faceCss(ctx, "mono")}font-size:44px;color:${card.accent};">${list}</div>`
    + `<div style="position:absolute;left:52px;right:52px;top:${divider}px;border-top:3px solid ${rgba(card.text, 0.14)};"></div>`
    + `<div style="position:absolute;left:52px;top:${divider + 36}px;${faceCss(ctx, "sans-flat")}font-size:64px;line-height:90px;color:${card.text};">${esc(text)}</div>`
    + `<div data-pid="${p}-g" style="position:absolute;left:${tog.x}px;top:${tog.y}px;width:200px;height:110px;border-radius:55px;background:${off};">`
    + `<div data-pid="${p}-k" style="position:absolute;left:12px;top:12px;width:86px;height:86px;border-radius:50%;background:${card.text};box-shadow:0 6px 16px rgba(0,0,0,.35);"></div></div>`
    + `<div data-pid="${p}-s" style="position:absolute;left:${Math.round(r.w * 0.42)}px;top:${Math.round(124 + rows * ROW_H * 0.3)}px;padding:6px 30px;border:8px solid ${light.accent};border-radius:18px;background:${light.color};color:${light.accent};${faceCss(ctx, "sans-flat")}font-size:64px;line-height:86px;letter-spacing:.06em;white-space:nowrap;opacity:0;transform:rotate(-10deg);">${esc(stamp)}</div>`
    + `${pointer(ctx, `${p}-c`)}</div>`;
  const flipAt = 500 + 640;
  const boxes = [
    box(`${p}-h`, header, "label", 44, { x: r.x + 52, y: r.y + 44, w: Math.min(inner, header.length * 27), h: 56 }),
    box(`${p}-l`, text, "body", 64, { x: r.x + 52, y: r.y + divider + 36, w: text.length * 38, h: 90 }),
  ];
  return {
    html,
    boxes,
    units: { whole: [p], lines: [p], words: [p] },
    entryParams: { "fade-up": { distance: 160, dur: 560 } },
    beats: [
      { at: 500, recipe: "cursor-click", targets: [`${p}-c`], params: { from: tip([r.w * 0.88, h + 520]), to: tip([tog.x + 100, tog.y + 55]), travel: 560 } },
      { at: flipAt, recipe: "toggle-flip", targets: [`${p}-g`, `${p}-k`], params: { off, on: card.accent, dx: 90 } },
      { at: flipAt + 240, recipe: "stamp-drop", targets: [`${p}-s`], params: { rotate: -10 } },
    ],
    impact: flipAt,
    settle: 300,
  };
}

module.exports = { text: "none", entries: ["fade-up", "pop-overshoot"], natural: () => "fade-up", actions: ["cursor-click"], measure, render };
