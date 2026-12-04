// @ts-check
const test = require("node:test");
const assert = require("node:assert/strict");

const load = () => import("../ui/public/js/modules/prototype-motion-fit.js");

test("a vertical video stage is scaled by the limiting side", async () => {
  const { fitScale } = await load();
  assert.equal(fitScale({ w: 1080, h: 1920 }, { w: 1200, h: 720 }), 0.375);
  assert.equal(fitScale({ w: 1920, h: 1080 }, { w: 960, h: 900 }), 0.5);
});

test("a stage smaller than the area is not enlarged, and bad sizes keep 1", async () => {
  const { fitScale } = await load();
  assert.equal(fitScale({ w: 320, h: 240 }, { w: 1200, h: 720 }), 1);
  assert.equal(fitScale({ w: 0, h: 1920 }, { w: 1200, h: 720 }), 1);
  assert.equal(fitScale({ w: 1080, h: 1920 }, { w: 0, h: 0 }), 1);
});
