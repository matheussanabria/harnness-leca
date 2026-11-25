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
const SHAPE = { sections: ["elementos", "marca", "revisao"], tabs: ["ambos", "camadas", "propriedades", "carrossel"], open: ["elementos"], tab: "ambos" };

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

test("CP-04: width, collapse, open sections and tab are saved and come back; stale or broken data is ignored", async () => {
  const { loadDock, saveDock } = await load();
  const store = memory();
  const first = loadDock(store, "k", SHAPE);
  assert.deepEqual(first, { width: 340, collapsed: false, open: ["elementos"], tab: "ambos" });
  const saved = { width: 480, collapsed: true, open: ["marca", "revisao"], tab: "propriedades" };
  saveDock(store, "k", saved);
  assert.deepEqual(loadDock(store, "k", SHAPE), saved);
  store.data.k = JSON.stringify({ width: 9999, collapsed: "yes", open: ["marca", "gone"], tab: "gone" });
  assert.deepEqual(loadDock(store, "k", SHAPE), { width: 560, collapsed: false, open: ["marca"], tab: "ambos" });
  store.data.k = "{not json";
  assert.deepEqual(loadDock(store, "k", SHAPE), first);
  assert.deepEqual(loadDock(null, "k", SHAPE), first);
  assert.doesNotThrow(() => saveDock({ getItem: () => null, setItem: () => { throw new Error("full"); } }, "k", first));
});

test("CP-06: a rail icon expands the dock on that tab", async () => {
  const { defaultDock, revealTab } = await load();
  const shown = revealTab({ ...defaultDock(["elementos"], "ambos"), collapsed: true }, "propriedades");
  assert.deepEqual(shown, { width: 340, collapsed: false, open: ["elementos"], tab: "propriedades" });
});
