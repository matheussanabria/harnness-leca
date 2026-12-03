// @ts-check
"use strict";
/**
 * The hand-authored motion@1 timeline of the F3 prototype (EP-30.17): the 20 s benchmark script in 5 scenes, written
 * only with the recipes of proto-f3-recipes.js. Scene times follow motion-2-quality-benchmark.md section 2.2.
 */
const { EASE, R, createTimeline, stairs } = require("./proto-f3-recipes");

const SIZE = { w: 1080, h: 1920 };
const DURATION = 20000;
const SCENES = [
  { id: "s1", name: "Gancho", intent: "hook", from: 0, to: 3500, transitionIn: "-" },
  { id: "s2", name: "Pedido", intent: "demo", from: 3500, to: 6500, transitionIn: "flash-cut" },
  { id: "s3", name: "Roteiro", intent: "quantify", from: 6500, to: 12000, transitionIn: "wipe-up" },
  { id: "s4", name: "Aprovação", intent: "demo", from: 12000, to: 16500, transitionIn: "whip-pan" },
  { id: "s5", name: "Chamada", intent: "cta", from: 16500, to: 20000, transitionIn: "zoom-through" },
];
const CREAM = "#F3ECE0";
const ORANGE = "#F08A5D";
const RUST = "#A63D1F";
const INK = "#1C1B1A";

/** Pointer tip offset inside the hand icon (110 px glyph). @param {number[]} p */
const tip = (p) => [p[0] - 38, p[1] - 6];

/** Scene roots: visibility and the four transitions (flash-cut, wipe-up, whip-pan, zoom-through). @param {any} tl */
function transitions(tl) {
  tl.use("flash-cut", "fx-flash");
  tl.key("s1", 0, { opacity: 1 });
  tl.key("s1", 3499, { opacity: 1 });
  tl.key("s1", 3500, { opacity: 0 });
  tl.key("fx-flash", 3380, { opacity: 0 });
  tl.key("fx-flash", 3490, { opacity: 1 }, EASE.in);
  tl.key("fx-flash", 3660, { opacity: 0 }, EASE.out);

  tl.use("wipe-up", "s3");
  tl.key("s2", 3499, { opacity: 0, transform: "translateY(0px)" });
  tl.key("s2", 3500, { opacity: 1 });
  tl.key("s2", 6500, { transform: "translateY(0px)" });
  tl.key("s2", 6950, { transform: "translateY(-260px)" }, EASE.out);
  tl.key("s2", 6951, { opacity: 0 });
  tl.key("s3", 6499, { opacity: 0, "clip-path": "inset(100% 0% 0% 0%)", transform: "translateX(0px)", filter: "blur(0px)" });
  tl.key("s3", 6500, { opacity: 1 });
  tl.key("s3", 6950, { "clip-path": "inset(0% 0% 0% 0%)" }, EASE.out);

  tl.use("whip-pan-out", "s3");
  tl.use("whip-pan-in", "s4");
  tl.key("s3", 11850, { transform: "translateX(0px)", filter: "blur(0px)" });
  tl.key("s3", 12150, { transform: "translateX(-1080px)", filter: "blur(28px)" }, EASE.in);
  tl.key("s3", 12151, { opacity: 0 });
  tl.key("s4", 11999, { opacity: 0, transform: "translateX(1080px) scale(1)", filter: "blur(28px)" });
  tl.key("s4", 12000, { opacity: 1 });
  tl.key("s4", 12400, { transform: "translateX(0px) scale(1)", filter: "blur(0px)" }, EASE.out);

  tl.use("zoom-through", "s4");
  tl.key("s4", 16300, { opacity: 1, transform: "translateX(0px) scale(1)", filter: "blur(0px)" });
  tl.key("s4", 16560, { opacity: 0, transform: "translateX(0px) scale(1.7)", filter: "blur(24px)" }, EASE.in);
  tl.key("s5", 16400, { opacity: 0, transform: "scale(0.72)", filter: "blur(20px)" });
  tl.key("s5", 16800, { opacity: 1, transform: "scale(1)", filter: "blur(0px)" }, EASE.out);
}

/** S1 hook: question words stagger in, the timer ring sweeps, "20" pops and "segundos?" takes the accent. @param {any} tl */
function hook(tl) {
  R.camera(tl, "s1-cam", [[0, 1, 0], [3500, 1.06, -24]]);
  R.parallaxBg(tl, "s1-blob1", 0, 3500, 160, -120, 1.2);
  R.parallaxBg(tl, "s1-blob2", 0, 3500, -140, 90, 1.1);
  R.staggerUp(tl, ["s1-w1", "s1-w2", "s1-w3", "s1-w4"], 120);
  R.maskUp(tl, "s1-sub", 560);
  R.drawLine(tl, "s1-arc", 700, 2750, "linear");
  tl.use("timer-head", "s1-head");
  tl.key("s1-head", 600, { opacity: 0, transform: "rotate(0deg)" });
  tl.key("s1-head", 700, { opacity: 1 });
  tl.key("s1-head", 3450, { transform: "rotate(360deg)" }, "linear");
  R.popOvershoot(tl, "s1-num", 900, 0.3, 560);
  R.scaleEmphasis(tl, "s1-num", 2300, 1.1);
  R.trackingIn(tl, "s1-key", 1300, "0.3em", "0em", 700);
  R.colorHighlight(tl, "s1-key", 2050, CREAM, ORANGE);
  R.drawLine(tl, "s1-uline", 2100, 450);
}

/** S2 demo: lines mask up, "uma frase." pops, the prompt types and the cursor sends it. @param {any} tl */
function request(tl) {
  R.camera(tl, "s2-cam", [[3500, 1.12, 40], [4300, 1, 0, EASE.out], [6500, 1.03, -10]]);
  R.parallaxBg(tl, "s2-blob1", 3500, 6950, -160, 120, 1.15);
  R.parallaxBg(tl, "s2-blob2", 3500, 6950, 180, -140, 1.1);
  R.maskUp(tl, "s2-l1", 3600);
  R.maskUp(tl, "s2-l2", 3700);
  R.popOvershoot(tl, "s2-key", 3880, 0.5, 560, 40);
  R.scaleEmphasis(tl, "s2-key", 5880, 1.08);
  R.drawLine(tl, "s2-uline", 4380, 460);
  R.fadeUp(tl, "s2-card", 4100, 140, 560);
  R.typeChars(tl, "s2-t1", 4500, 16, 42);
  R.typeChars(tl, "s2-t2", 5220, 11, 42);
  R.cursorClick(tl, "s2-cur", tip([720, 1600]), tip([908, 1100]), 5150, 560);
  R.press(tl, "s2-btn", 5720);
  R.ripple(tl, "s2-ripple", 5800, 650);
}

/** S3 quantify: 4 h rolls down to 2 min while the bar shrinks on the same stair, then the five scenes fill. @param {any} tl */
function script(tl) {
  R.camera(tl, "s3-cam", [[6500, 1, 0], [9350, 1.03, 0], [9560, 1.1, 0, EASE.pop], [10050, 1.06, 0, EASE.out], [12150, 1.09, -20]]);
  R.gridScroll(tl, "s3-grid", 6500, 12150, -270);
  R.parallaxBg(tl, "s3-blob1", 6500, 12150, -220, 160, 1.2);
  R.maskUp(tl, "s3-l1", 6750);
  R.maskUp(tl, "s3-l2", 6840);
  R.maskUp(tl, "s3-l3", 6930);
  R.popOvershoot(tl, "s3-count", 7050, 0.7, 500);
  R.scaleEmphasis(tl, "s3-count", 9350, 1.08);
  R.countUp(tl, "s3-strip", 7350, 7, 250, 2000);
  R.barTo(tl, "s3-bar", 7000, 0, 936, 350);
  R.barTo(tl, "s3-bar", 7350, 936, 64, 2000, stairs(6));
  tl.key("s3-bar", 9350, { "background-color": "#FFF6EA" });
  tl.key("s3-bar", 9600, { "background-color": INK }, EASE.out);
  R.fadeUp(tl, "s3-lab1", 7150);
  R.drawLine(tl, "s3-strike", 9450, 350);
  R.fadeUp(tl, "s3-lab2", 9650);
  tl.use("fill-steps", "s3-fill");
  tl.key("s3-fill", 9800, { "clip-path": "inset(0% 100% 0% 0%)" });
  tl.key("s3-fill", 11200, { "clip-path": "inset(0% 0% 0% 0%)" }, "steps(5, end)");
  R.popOvershoot(tl, "s3-chip", 11250, 0.6, 450);
}

/** S4 demo: the cursor flips the approve toggle, the stamp drops, the export bar fills. @param {any} tl */
function approve(tl) {
  R.camera(tl, "s4-cam", [[12000, 1, 0], [16300, 1.05, -20]]);
  R.parallaxBg(tl, "s4-blob1", 12000, 16560, 200, -120, 1.2);
  R.parallaxBg(tl, "s4-blob2", 12000, 16560, -180, -160, 1.15);
  R.staggerUp(tl, ["s4-w1", "s4-w2", "s4-w3"], 12250, 100);
  R.fadeUp(tl, "s4-key", 12450, 60, 500);
  R.colorHighlight(tl, "s4-key", 13780, INK, RUST);
  R.scaleEmphasis(tl, "s4-key", 13780, 1.08);
  R.fadeUp(tl, "s4-card", 12600, 160, 560);
  R.cursorClick(tl, "s4-cur", tip([860, 1660]), tip([808, 1061]), 13100, 560);
  R.toggleFlip(tl, "s4-tog", "s4-knob", 13740, ["#4A4642", ORANGE]);
  R.stampDrop(tl, "s4-stamp", 13980);
  R.fadeUp(tl, "s4-exp", 14350);
  R.barTo(tl, "s4-prog", 14550, 0, 936, 1650, "linear");
  R.fadeUp(tl, "s4-meta", 14750, 30, 400);
}

/** S5 cta: "Comente" tracks in, HARNESS types in the comment field and glows, the reward chip pops. @param {any} tl */
function cta(tl) {
  R.camera(tl, "s5-cam", [[16500, 1, 0], [20000, 1.07, -30]]);
  R.parallaxBg(tl, "s5-blob1", 16500, 20000, 60, 80, 1.25);
  R.parallaxBg(tl, "s5-blob2", 16500, 20000, 200, -160, 1.15);
  R.trackingIn(tl, "s5-lead", 16650, "0.25em", "0em", 700);
  R.popOvershoot(tl, "s5-pill", 16850, 0.8, 520);
  R.typeChars(tl, "s5-word", 17350, 7, 85);
  R.blink(tl, "s5-caret", 17950, 20000, 450);
  R.glow(tl, "s5-lead", 17400, "240,138,93", 600);
  tl.use("glow", "s5-pill");
  tl.key("s5-pill", 17950, { filter: "drop-shadow(0px 0px 0px rgba(240,138,93,0))" });
  tl.key("s5-pill", 18450, { filter: "drop-shadow(0px 0px 44px rgba(240,138,93,.75))" }, EASE.out);
  tl.key("s5-pill", 19200, { filter: "drop-shadow(0px 0px 18px rgba(240,138,93,.35))" }, EASE.out);
  tl.key("s5-pill", 19950, { filter: "drop-shadow(0px 0px 44px rgba(240,138,93,.75))" }, EASE.out);
  R.fadeUp(tl, "s5-sub", 18250);
  R.popOvershoot(tl, "s5-chip", 18450, 0.5, 560);
  R.scaleEmphasis(tl, "s5-chip", 19350, 1.07);
}

function buildTimeline() {
  const tl = createTimeline();
  transitions(tl);
  hook(tl);
  request(tl);
  script(tl);
  approve(tl);
  cta(tl);
  return { doc: tl.build({ duration: DURATION, fps: 30, size: SIZE }), usage: tl.usage };
}

module.exports = { buildTimeline, SCENES, DURATION, SIZE };
