// @ts-check
// EP-35.04: hook title of a suggested clip.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { loadTitleExamples, checkTitle, MAX_EXAMPLES } = require("../ui/server/services/video-suggest-titles.service");
const { buildPrompt, parseAnswer } = require("../ui/server/services/video-suggest-prompt.service");
const { saveClips, validateClips } = require("../ui/server/services/video-clips.service");
const { folderFor } = require("../ui/server/services/video-batch.service");

const chunk = { startMs: 0, endMs: 600000, lines: "[10] hoje vamos falar do Newton e dos genios da matematica\n[20] o russo que resolveu o problema", markers: 0 };
const answer = (/** @type {string} */ titulo) => JSON.stringify({ momentos: [{ inicio: 10, fim: 60, titulo, gancho: "g", por_que_viraliza: "r", nota: 7 }] });

test("CP-01: the prompt defines the hook title and carries the examples from the file, not from the code", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness titulos "));
  try {
    const file = path.join(dir, "ex.json");
    fs.writeFileSync(file, JSON.stringify({ examples: ["Titulo Um", "Titulo Dois", 7, "", "T3", "T4", "T5", "T6"] }));
    const examples = loadTitleExamples(file);
    assert.equal(examples.length, MAX_EXAMPLES, "only text entries, at most five");
    const prompt = buildPrompt(chunk, { titleExamples: examples });
    assert.match(prompt, /Titulo gancho: especifico/);
    assert.match(prompt, /ate 80 caracteres/);
    assert.ok(prompt.includes('"Titulo Um"') && !prompt.includes("T6"));
    assert.ok(!buildPrompt(chunk).includes("Exemplos de titulo"), "no examples, no line about them");
    assert.deepEqual(loadTitleExamples(path.join(dir, "missing.json")), []);
    fs.writeFileSync(file, "not json");
    assert.deepEqual(loadTitleExamples(file), []);
  } finally { removeDir(dir); }
});

test("CP-01: the shipped example file holds the three titles the person approved", () => {
  const examples = loadTitleExamples(path.join(__dirname, "..", "global", "video-title-examples.json"));
  assert.equal(examples.length, 3);
  assert.ok(examples.some((t) => t.startsWith("Isaac Newton")));
});

test("CP-01: the title is limited to 80 characters when the answer is read", () => {
  const [c] = parseAnswer(answer("Newton ".repeat(30)), chunk);
  assert.ok(c.title.length <= 80);
});

test("CP-02: an edited title is saved and names the output folder", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness titulos "));
  try {
    const item = { id: "c1", origin: "manual", state: "accepted", startMs: 1000, endMs: 30000, target: "reels", title: "Isaac Newton, um Genio alem de sua epoca" };
    const saved = saveClips(dir, { schema: "video-clips@1", source: null, rev: 0, items: [item] }, { durationMs: 600000 });
    assert.equal(saved.items[0].title, item.title);
    assert.equal(folderFor(saved.items[0]), "c1-isaac-newton-um-genio-alem-de-sua-epoca");
  } finally { removeDir(dir); }
});

test("CP-03: a proper name that the speech never says is flagged, a name it says is not", () => {
  assert.equal(parseAnswer(answer("Newton e o genio"), chunk)[0].titleCheck, "ok");
  assert.equal(parseAnswer(answer("Galileu venceu a igreja"), chunk)[0].titleCheck, "revisar");
  assert.equal(checkTitle("O Russo que resolveu um problema", chunk.lines), "ok", "an opener word is not a name; Russo is in the speech");
  assert.equal(checkTitle("A MELHOR abstracao do que sao os NUMEROS", chunk.lines), "ok", "ALL CAPS words are emphasis");
  assert.equal(checkTitle("Isaac Newton, um Genio", chunk.lines), "revisar", "Isaac is not in the speech");
  assert.equal(checkTitle("tudo em minusculas", chunk.lines), "ok");
});

test("CP-03: the flag is stored in the suggestion and a value other than ok or revisar is refused", () => {
  const base = { id: "s1", origin: "suggested", state: "pending", startMs: 1000, endMs: 30000, target: "reels", title: "t", suggestion: { hook: "h", reason: "r", score: 5, engine: "claude", model: "haiku", titleCheck: "revisar" } };
  const doc = (/** @type {any} */ item) => ({ schema: "video-clips@1", source: null, rev: 0, items: [item] });
  assert.equal(validateClips(doc(base), { durationMs: 600000 }).items[0].suggestion?.titleCheck, "revisar");
  assert.throws(() => validateClips(doc({ ...base, suggestion: { ...base.suggestion, titleCheck: "sim" } }), { durationMs: 600000 }), /titleCheck/);
  const old = { ...base, suggestion: { hook: "h", reason: "r", score: 5, engine: "claude", model: "haiku" } };
  assert.equal(validateClips(doc(old), { durationMs: 600000 }).items[0].suggestion?.titleCheck, undefined, "clips saved before this story still load");
});
