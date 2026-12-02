// EP-35.02 CP-05: the filter of the suggestions by entity (ui/web/src/features/video/entity-filter.ts).
const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "web", "src", "features", "video", "entity-filter.ts")).href);
const sug = (id, names, state = "pending") => ({ id, origin: "suggested", state, startMs: 0, endMs: 60000, target: "reels", title: id, suggestion: { hook: "", reason: "", score: 6, engine: "e", model: "m", entities: names.map((name) => ({ name, type: "pessoa" })) } });
const manual = { id: "m1", origin: "manual", state: "accepted", startMs: 0, endMs: 60000, target: "reels", title: "m" };
const items = [sug("a", ["Newton", "Mecânica"]), sug("b", ["Galileu"]), sug("c", ["newton"]), sug("d", ["Gauss"], "accepted"), manual];

test("CP-05: the chips list each name once, accents and case ignored, from pending suggestions only", async () => {
  const { entityNames } = await load();
  assert.deepEqual(entityNames(items), ["Galileu", "Mecânica", "Newton"], "Gauss belongs to an accepted clip");
});

test("CP-05: a chosen entity hides the pending suggestions that do not cite it, nothing else", async () => {
  const { visibleItems, filterSummary } = await load();
  assert.deepEqual(visibleItems(items, "Newton").map((c) => c.id), ["a", "c", "d", "m1"]);
  assert.equal(visibleItems(items, null).length, 5, "Todas shows everything");
  assert.equal(filterSummary(items, "Newton"), "Mostrando 2 de 3 sugestões com Newton.");
  assert.equal(filterSummary(items, null), "Mostrando 3 de 3 sugestões.");
});
