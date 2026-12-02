// @ts-check
// EP-35.02: entities of a suggested clip.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { validEntities, groupByEntity } = require("../ui/server/services/video-suggest-entities.service");
const { buildPrompt, parseAnswer } = require("../ui/server/services/video-suggest-prompt.service");
const { validateClips } = require("../ui/server/services/video-clips.service");
const { writeSuggestions } = require("../ui/server/services/video-suggest-job.service");
const { readClips } = require("../ui/server/services/video-clips.service");

const lines = "[10] hoje vamos falar do Newton e da Mecânica Newtoniana\n[40] depois o Galileu e a Igreja de Roma";
const chunk = { startMs: 0, endMs: 600000, lines, markers: 0 };
const cand = (/** @type {number} */ s, /** @type {number} */ e, /** @type {string[]} */ names, score = 5) => ({ startMs: s, endMs: e, title: `t${s}`, hook: "h", reason: "r", score, entities: names.map((name) => ({ name, type: /** @type {"pessoa"} */ ("pessoa") })) });

test("CP-01: two close candidates about Newton become one with Newton as entity", () => {
  const [one, ...rest] = groupByEntity([cand(100000, 140000, ["Newton"], 5), cand(170000, 210000, ["Newton", "Galileu"], 7)]);
  assert.equal(rest.length, 0);
  assert.equal(one.startMs, 100000);
  assert.equal(one.endMs, 210000);
  assert.equal(one.title, "t170000", "the best score leads the text");
  assert.deepEqual(one.entities.map((e) => e.name), ["Newton", "Galileu"]);
});

test("CP-01: far apart, too long together, or without a shared entity: not grouped", () => {
  assert.equal(groupByEntity([cand(0, 40000, ["Newton"]), cand(400000, 440000, ["Newton"])]).length, 2, "gap over 2 min");
  assert.equal(groupByEntity([cand(0, 100000, ["Newton"]), cand(110000, 220000, ["Newton"])]).length, 2, "220 s together is over 3 min");
  assert.equal(groupByEntity([cand(0, 40000, ["Newton"]), cand(50000, 90000, ["Gauss"])]).length, 2, "other entity");
  assert.equal(groupByEntity([cand(0, 40000, []), cand(50000, 90000, [])]).length, 2, "no entity at all");
});

test("CP-02: an entity the speech never says is dropped; case and accents do not matter", () => {
  const raw = [{ nome: "newton", tipo: "pessoa" }, { nome: "Mecanica Newtoniana", tipo: "simbolo" }, { nome: "Euclides", tipo: "pessoa" }, { nome: "Roma", tipo: "regiao" }, { nome: "Rom", tipo: "regiao" }, { nome: "Newton", tipo: "x" }];
  const got = validEntities(raw, lines);
  assert.deepEqual(got.map((e) => e.name), ["newton", "Mecanica Newtoniana", "Roma"], "Euclides is not said, Rom is only part of a word, the second Newton repeats");
  assert.deepEqual(validEntities(raw, /** @type {any} */ (undefined)), []);
  assert.deepEqual(validEntities("x", lines), []);
  const answer = JSON.stringify({ momentos: [{ inicio: 10, fim: 60, titulo: "T", gancho: "g", por_que_viraliza: "r", nota: 7, entidades: [{ nome: "Newton", tipo: "pessoa" }, { nome: "Gauss", tipo: "pessoa" }] }] });
  assert.deepEqual(parseAnswer(answer, chunk)[0].entities, [{ name: "Newton", type: "pessoa" }]);
});

test("CP-03: the entities are stored in the suggestion, so the list can filter by them", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness entidades "));
  try {
    const request = /** @type {any} */ ({ engine: "claude", model: "haiku", target: "reels", source: "bruto/a.mp4", durationMs: 600000, count: 5 });
    writeSuggestions(dir, request, [cand(20000, 80000, ["Newton"]), cand(200000, 260000, ["Gauss"])]);
    const items = readClips(dir).items;
    const byNewton = items.filter((i) => i.suggestion?.entities?.some((e) => e.name === "Newton"));
    assert.equal(byNewton.length, 1);
    assert.equal(byNewton[0].startMs, 20000);
  } finally { removeDir(dir); }
});

test("CP-04: the prompt asks for entities and the contract refuses a bad one", () => {
  assert.match(buildPrompt(chunk), /entidades/);
  const base = { id: "s1", origin: "suggested", state: "pending", startMs: 1000, endMs: 30000, target: "reels", title: "t", suggestion: { hook: "h", reason: "r", score: 5, engine: "claude", model: "haiku", entities: [{ name: "Newton", type: "pessoa" }] } };
  const doc = (/** @type {any} */ item) => ({ schema: "video-clips@1", source: null, rev: 0, items: [item] });
  assert.equal(validateClips(doc(base), { durationMs: 600000 }).items[0].suggestion?.entities?.[0].name, "Newton");
  const bad = (/** @type {any} */ entities) => doc({ ...base, suggestion: { ...base.suggestion, entities } });
  assert.throws(() => validateClips(bad([{ name: "X", type: "alien" }]), { durationMs: 600000 }), /entities/);
  assert.throws(() => validateClips(bad([{ name: "", type: "pessoa" }]), { durationMs: 600000 }), /entities/);
  assert.throws(() => validateClips(bad("Newton"), { durationMs: 600000 }), /entities/);
});
