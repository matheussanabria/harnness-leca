const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = () => import(pathToFileURL(path.join(__dirname, "..", "ui", "public", "js", "modules", "chat-dictation.js")).href);

test("CP-01: spoken text goes at the caret with one space on each side", async () => {
  const { insertDictation } = await load();
  assert.equal(insertDictation("Olá", "tudo bem", "obrigado"), "Olá tudo bem obrigado");
  assert.equal(insertDictation("Olá ", " tudo bem ", " fim"), "Olá tudo bem fim");
});

test("CP-02: no speech leaves the field unchanged", async () => {
  const { insertDictation } = await load();
  assert.equal(insertDictation("antes ", "", "depois"), "antes depois");
  assert.equal(insertDictation("só isso", "   ", ""), "só isso");
});

test("CP-03: an empty field receives only the phrase", async () => {
  const { insertDictation } = await load();
  assert.equal(insertDictation("", "olá mundo", ""), "olá mundo");
});
