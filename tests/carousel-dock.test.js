// EP-26.15: the pure state of the carousel side dock. Width limits, collapse and sections, and what is saved and
// loaded. Pure TypeScript through Node type stripping; no DOM, no network.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = () => import(pathToFileURL(path.join(__dirname, "../ui/web/src/shared/dock/dock-state.ts")).href);
const memory = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), data };
};
const KNOWN = ["slide", "elementos", "marca", "revisao"];

test("CP-02: the width stays between 280 and 560 px and a bad value falls back to 340", async () => {
  const { clampWidth, DOCK_DEFAULT } = await load();
  assert.equal(clampWidth(100), 280);
  assert.equal(clampWidth(900), 560);
  assert.equal(clampWidth(412.6), 413);
  assert.equal(clampWidth(Number.NaN), DOCK_DEFAULT);
  assert.equal(DOCK_DEFAULT, 340);
});

test("CP-01: several sections can be open at once, and revealing a section expands the dock", async () => {
  const { defaultDock, toggleSection, revealSection } = await load();
  let s = defaultDock(["slide"]);
  s = toggleSection(s, "marca");
  assert.deepEqual(s.open, ["slide", "marca"]);
  s = toggleSection(s, "slide");
  assert.deepEqual(s.open, ["marca"]);
  const rail = { ...s, collapsed: true };
  const shown = revealSection(rail, "revisao");
  assert.equal(shown.collapsed, false);
  assert.deepEqual(shown.open, ["marca", "revisao"]);
  assert.equal(revealSection(shown, "revisao").open.length, 2, "opening an open section changes nothing");
});

test("CP-04: width, collapse and open sections are saved and come back; stale or broken data is ignored", async () => {
  const { loadDock, saveDock } = await load();
  const store = memory();
  const first = loadDock(store, "k", KNOWN, ["slide"]);
  assert.deepEqual(first, { width: 340, collapsed: false, open: ["slide"] });
  saveDock(store, "k", { width: 480, collapsed: true, open: ["marca", "revisao"] });
  assert.deepEqual(loadDock(store, "k", KNOWN, ["slide"]), { width: 480, collapsed: true, open: ["marca", "revisao"] });
  store.data.k = JSON.stringify({ width: 9999, collapsed: "yes", open: ["marca", "gone"] });
  assert.deepEqual(loadDock(store, "k", KNOWN, ["slide"]), { width: 560, collapsed: false, open: ["marca"] });
  store.data.k = "{not json";
  assert.deepEqual(loadDock(store, "k", KNOWN, ["slide"]), { width: 340, collapsed: false, open: ["slide"] });
  assert.deepEqual(loadDock(null, "k", KNOWN, ["slide"]), { width: 340, collapsed: false, open: ["slide"] });
  assert.doesNotThrow(() => saveDock({ getItem: () => null, setItem: () => { throw new Error("full"); } }, "k", first));
});
