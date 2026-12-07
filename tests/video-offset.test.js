const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");

const load = () => import(pathToFileURL(path.resolve(__dirname, "..", "ui", "public", "js", "modules", "video-offset.js")).href);

test("CP-offset-01: px of the 1920 frame become a percentage of its height", async () => {
  const { pxToPct } = await load();
  assert.equal(pxToPct(0), 0);
  assert.equal(pxToPct(192), 10);
  assert.equal(pxToPct(-96), -5);
});

test("CP-offset-02: a percentage becomes whole px and never leaves the stored limit", async () => {
  const { pctToPx } = await load();
  assert.equal(pctToPx(5), 96);
  assert.equal(pctToPx(-2.5), -48);
  assert.equal(pctToPx(50), 200);
  assert.equal(pctToPx(-50), -200);
});

test("CP-offset-03: the label uses a decimal comma", async () => {
  const { pctLabel } = await load();
  assert.equal(pctLabel(3.1), "3,1%");
  assert.equal(pctLabel(-10), "-10%");
});
