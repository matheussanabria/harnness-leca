// @ts-check
"use strict";
/**
 * icon-badge (video-scenes@2, EP-30.21): the symbol of the subject. Large in the opening; with corner true it is the
 * small mark at the top right that keeps the subject on screen and takes no room in the layout.
 * props: icon, corner.
 */
const { faceCss, at, icon, iconProp } = require("./v2-common");
const { BlockError } = require("./v2-common");

const LARGE = 200;
const SMALL = 110;

/** @param {any} input */
const measure = (input) => (input.props.corner ? { w: SMALL, h: 0 } : { w: LARGE, h: LARGE });

/** @param {any} input */
function render(input) {
  const { prefix: p, rect: r, ctx, props } = input;
  const name = iconProp(props);
  if (!name) throw new BlockError("props.icon", "icon_unknown", "icon-badge needs an icon");
  const corner = Boolean(props.corner);
  const side = corner ? SMALL : LARGE;
  const rect = corner ? { x: ctx.size.w - SMALL - 72, y: 90, w: SMALL, h: SMALL } : r;
  const accent = ctx.colors.accent;
  const html = `<div data-pid="${p}" data-role="${input.role}" style="${at(rect)}${faceCss(ctx, "sans")}border:${corner ? 4 : 8}px solid ${accent};border-radius:${Math.round(side * 0.28)}px;color:${accent};font-size:${Math.round(side * 0.45)}px;line-height:${side - (corner ? 8 : 16)}px;text-align:center;">${icon(name)}</div>`;
  return { html, boxes: [], units: { whole: [p], lines: [p], words: [p] }, beats: [], emphasis: [p], entryParams: { "pop-overshoot": { from: 0.4, dur: 600 } } };
}

module.exports = { text: "none", entries: ["pop-overshoot", "fade-up"], natural: () => "pop-overshoot", actions: [], measure, render };
