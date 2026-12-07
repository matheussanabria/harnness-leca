const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");

const load = () => import(pathToFileURL(path.resolve(__dirname, "..", "ui", "public", "js", "modules", "video-grid-model.js")).href);

test("CP-grid-01: 12 columns fill the stage between the margins", async () => {
  const { columns, STAGE, GRID } = await load();
  const cols = columns();
  assert.equal(cols.length, 12);
  assert.equal(cols[0].x, GRID.margin);
  const last = cols[11];
  assert.ok(Math.abs(last.x + last.w - (STAGE.w - GRID.margin)) < 1e-9);
});

test("CP-grid-02: snap rounds to the 8 px baseline and leaves non numbers alone", async () => {
  const { snap, snapField } = await load();
  assert.equal(snap(13), 16);
  assert.equal(snap(-13), -16);
  assert.equal(snapField("13px"), "16");
  assert.equal(snapField("calc(1px)"), "calc(1px)");
  assert.equal(snapField(""), "");
});

test("CP-grid-03: span returns the x and width of consecutive columns", async () => {
  const { span, columns, GRID } = await load();
  const s = span(0, 12);
  assert.equal(s.x, GRID.margin);
  assert.ok(Math.abs(s.w - (1080 - GRID.margin * 2)) < 1e-9);
  assert.equal(span(2, 1).x, columns()[2].x);
});
