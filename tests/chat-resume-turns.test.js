const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = async () => {
  const dir = path.join(__dirname, "..", "ui", "public", "js");
  const { buildResumeTurns } = await import(pathToFileURL(path.join(dir, "modules", "chat-resume-turns.js")).href);
  const { parseChat } = await import(pathToFileURL(path.join(dir, "shared", "markdown.js")).href);
  return { buildResumeTurns, parseChat };
};
const ENGINES = new Set(["claude", "gemini", "opencode", "codex", "ollama"]);

test("narration between tool calls goes to thinking; only the last text is the answer", async () => {
  const { buildResumeTurns, parseChat } = await load();
  const md = [
    "## Você", "reexporta o balancete", "",
    "## Claude", "Olho a tela para ver o que está aberto.", "",
    ":::thinking", "raciocinio interno", ":::", "",
    ":::tool click | botao", "--- entrada", "{}", "--- resultado", "ok", ":::", "",
    "Exportado. Rodo a varredura.", "",
    ":::tool bash | node x", "--- entrada", "{}", "--- resultado", "ok", ":::", "",
    "Pendências que não consigo fazer sozinha",
  ].join("\n");
  const turns = buildResumeTurns(parseChat(md), ENGINES);
  assert.equal(turns.length, 2);
  assert.equal(turns[1].text, "Pendências que não consigo fazer sozinha");
  assert.match(turns[1].thinking, /Olho a tela/);
  assert.match(turns[1].thinking, /raciocinio interno/);
  assert.match(turns[1].thinking, /Exportado/);
  assert.equal(turns[1].engine, "claude");
});

test("a single answer keeps its own thinking and does not merge across user turns", async () => {
  const { buildResumeTurns, parseChat } = await load();
  const md = ["## Você", "a", "", "## Claude", ":::thinking", "p1", ":::", "", "r1", "", "## Você", "b", "", "## Claude", "r2"].join("\n");
  const turns = buildResumeTurns(parseChat(md), ENGINES);
  assert.deepEqual(turns.map((t) => t.role), ["user", "assistant", "user", "assistant"]);
  assert.equal(turns[1].thinking, "p1");
  assert.equal(turns[3].thinking, "");
});

test("different engines after one user turn stay as separate answers", async () => {
  const { buildResumeTurns, parseChat } = await load();
  const md = ["## Você", "q", "", "## Claude", "resposta A", "", "## Gemini", "resposta B"].join("\n");
  const turns = buildResumeTurns(parseChat(md), ENGINES);
  assert.deepEqual(turns.slice(1).map((t) => [t.engine, t.text]), [["claude", "resposta A"], ["gemini", "resposta B"]]);
});
