// EP-37.07: geometry of the live preview (ui/web/src/features/video/compose-preview.ts) against the render rules.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "compose-preview.ts")).href);
const SRC = { w: 1920, h: 1080 };
const OUT = { w: 270, h: 480 };
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test("the game takes the chosen width, sits on the position and is centred with bars", async () => {
  const { gameRects } = await load();
  const { from, to } = gameRects(0.6, 1, SRC, OUT);
  near(from.w, 1152);
  near(from.x, 1920 - 1152, 0.5);
  near(to.w, 270);
  near(to.h, (270 * 1080) / 1152);
  near(to.y, (480 - to.h) / 2);
  const whole = gameRects(1, 0.3, SRC, OUT);
  near(whole.from.x, 0);
  near(whole.to.h, 270 * 9 / 16);
  const frame = gameRects(9 / 16 / (16 / 9), 0.5, SRC, OUT);
  near(frame.to.h, 480, 0.5);
  near(frame.to.y, 0, 0.5);
});

test("the facecam window has the size, corner, radius and border of the render", async () => {
  const { facecamRects } = await load();
  const cam = { x: 0.78, y: 0.35, w: 0.2, h: 0.3, corner: "tr", size: 0.28, shape: "rounded", borderWidth: 3 };
  const r = facecamRects(cam, SRC, OUT);
  near(r.to.w, 0.28 * 270);
  near(r.to.x, 270 - r.to.w - (24 / 1080) * 270);
  near(r.to.y, (24 / 1080) * 270);
  near(r.radius, 0.12 * r.to.w);
  near(r.border, (3 / 1080) * 270);
  near(r.to.h, (r.to.w * (0.3 * 1080)) / (0.2 * 1920));
  const circle = facecamRects({ ...cam, shape: "circle", corner: "bl" }, SRC, OUT);
  near(circle.to.w, circle.to.h);
  near(circle.radius, circle.to.w / 2);
  near(circle.to.y, 480 - circle.to.h - (24 / 1080) * 270);
  near(circle.to.x, (24 / 1080) * 270);
  assert.equal(facecamRects({ ...cam, shape: "rect" }, SRC, OUT).radius, 0);
});

test("the blurred copy shows the middle of the visible part, with the proportion of the screen", async () => {
  const { coverRect } = await load();
  const wide = coverRect({ x: 768, y: 0, w: 1152, h: 1080 }, OUT);
  near(wide.w / wide.h, 270 / 480);
  near(wide.h, 1080);
  near(wide.x + wide.w / 2, 768 + 576);
  const tall = coverRect({ x: 0, y: 0, w: 400, h: 1000 }, OUT);
  near(tall.w, 400);
  near(tall.y + tall.h / 2, 500);
});
