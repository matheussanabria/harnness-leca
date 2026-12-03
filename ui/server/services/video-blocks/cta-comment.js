// @ts-check
"use strict";
/**
 * cta-comment: a call to action drawn as the action itself, a comment field that fills with the keyword and a
 * reward pill below it (EP-30.03). props: lead (default "Comenta"), keyword, reward (optional), slot (default center).
 */
const { esc, px, sceneColors, cardColors, font, at, track, inSlot, reqText, optText } = require("./common");

/** @param {Record<string, any>} props @param {any} ctx */
function render(props, ctx) {
  const keyword = reqText(props, "keyword", 24);
  const lead = optText(props, "lead", 24, "Comenta");
  const reward = props.reward === undefined ? "" : reqText(props, "reward", 40);
  const bg = sceneColors(ctx);
  const card = cardColors(ctx);
  const small = ctx.profile.textScale.small;
  const leadEl = `<div data-pid="${ctx.prefix}-lead" style="font-family:${font(ctx, "display")};font-weight:700;font-size:${px(ctx, ctx.profile.textScale.medium)}px;color:${bg.text};text-align:center;max-width:100%;overflow-wrap:anywhere;">${esc(lead)}</div>`;
  const pill = `<div data-pid="${ctx.prefix}-pill" style="box-sizing:border-box;max-width:100%;margin-top:${px(ctx, 28)}px;background:${bg.text};color:${bg.color};border-radius:${px(ctx, 60)}px;padding:${px(ctx, 22)}px ${px(ctx, 40)}px;display:flex;align-items:center;gap:${px(ctx, 18)}px;">`
    + `<span style="flex:none;width:${px(ctx, 26)}px;height:${px(ctx, 26)}px;border-radius:50%;border:${px(ctx, 4)}px solid ${bg.color};opacity:0.7;"></span>`
    + `<span data-pid="${ctx.prefix}-key" style="display:inline-block;font-family:${font(ctx, "body")};font-weight:800;font-size:${px(ctx, small * 1.2)}px;letter-spacing:0.06em;text-transform:uppercase;overflow-wrap:anywhere;">${esc(keyword)}</span></div>`;
  const rewardEl = reward
    ? `<div data-pid="${ctx.prefix}-reward" style="margin-top:${px(ctx, 24)}px;background:${card.color};color:${card.text};border-radius:${px(ctx, 40)}px;padding:${px(ctx, 14)}px ${px(ctx, 30)}px;font-family:${font(ctx, "mono")};font-size:${px(ctx, small * 0.75)}px;text-align:center;overflow-wrap:anywhere;">${esc(reward)}</div>`
    : "";
  const tracks = [
    track(`${ctx.prefix}-lead`, [{ t: at(ctx, 0), props: { opacity: 0 } }, { t: at(ctx, 300), props: { opacity: 1 }, ease: "ease-out" }]),
    track(`${ctx.prefix}-pill`, [
      { t: at(ctx, 200), props: { opacity: 0, transform: "scale(0.85)" } },
      { t: at(ctx, 550), props: { opacity: 1, transform: "scale(1)" }, ease: "cubic-bezier(0.2, 0.9, 0.3, 1)" },
    ]),
    track(`${ctx.prefix}-key`, [
      { t: at(ctx, 550), props: { "clip-path": "inset(0 100% 0 0)" } },
      { t: at(ctx, 1050), props: { "clip-path": "inset(0 0% 0 0)" }, ease: "ease-out" },
    ]),
  ];
  if (reward) {
    tracks.push(track(`${ctx.prefix}-reward`, [
      { t: at(ctx, 1150), props: { opacity: 0, transform: `translateY(${px(ctx, 20)}px)` } },
      { t: at(ctx, 1500), props: { opacity: 1, transform: "translateY(0px)" }, ease: "ease-out" },
    ]));
  }
  return { html: inSlot(ctx, props.slot, "center", leadEl + pill + rewardEl), tracks, minDuration: reward ? 1800 : 1300 };
}

module.exports = { render };
