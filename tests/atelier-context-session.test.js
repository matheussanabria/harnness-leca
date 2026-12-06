const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { openContextSession, MAX_DELTAS } = require("../ui/server/services/atelier-context-session.service");
const { buildEngineModelTurn } = require("../ui/server/services/atelier-cli-engine-turn.service");
const { TOOL_INSTRUCTION, TOOL_REMINDER } = require("../ui/server/services/atelier-tool-instruction.service");

const BIG = `<main data-x="big">${"<p>linha</p>".repeat(900)}FIM-DA-TELA</main>`;
let n = 0;

function proto() {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "ctx-"));
  const dir = path.join(projectDir, "design", "prototypes", "p");
  fs.mkdirSync(path.join(dir, "screens"), { recursive: true });
  fs.mkdirSync(path.join(dir, "styles"), { recursive: true });
  const write = (file, text) => fs.writeFileSync(path.join(dir, file), text);
  write("screens/home.html", "<main>HOME-ORIGINAL</main>");
  write("screens/lista.html", BIG);
  write("styles/proto.css", ".a{color:var(--x)}\n");
  const id = `sess-${(n += 1)}`;
  const open = (extra = {}) => openContextSession({ engine: "claude", sessionId: id, projectDir, protoId: "p", instruction: "I", ...extra });
  const run = (extra) => { const s = open(extra); const text = s.context(); s.commit(); return { text, incremental: s.incremental }; };
  return { write, open, run, dir };
}

test("CP-01: a new session gets the full context, as do engines that keep no session", () => {
  const p = proto();
  const first = p.run();
  assert.strictEqual(first.incremental, false);
  assert.ok(first.text.includes("HOME-ORIGINAL") && first.text.includes("Regras para continuar"));
  p.run({ engine: "gemini" });
  assert.strictEqual(p.run({ engine: "gemini" }).incremental, false);
});

test("CP-02: a resumed session without changes gets only the short note", () => {
  const p = proto();
  p.run();
  const second = p.run();
  assert.strictEqual(second.incremental, true);
  assert.match(second.text, /Nada mudou/);
  assert.ok(!second.text.includes("HOME-ORIGINAL") && second.text.length < 600);
});

test("CP-03: changes made outside the conversation are sent, and only them", () => {
  const p = proto();
  p.run();
  p.write("screens/home.html", "<main>HOME-RESTAURADA</main>");
  p.write("styles/proto.css", ".a{color:var(--x)}\n\n.nova{gap:var(--y)}\n");
  const t = p.run().text;
  assert.ok(t.includes("HOME-RESTAURADA") && t.includes(".nova") && !t.includes(".a{"));
  assert.ok(!t.includes("FIM-DA-TELA"));
  fs.rmSync(path.join(p.dir, "screens", "home.html"));
  assert.match(p.run().text, /Telas removidas: home/);
});

test("CP-03: what the agent wrote during the run is not sent back", () => {
  const p = proto();
  const s = p.open();
  s.context();
  p.write("screens/home.html", "<main>ESCRITA-PELO-AGENTE</main>");
  s.commit();
  assert.ok(!p.run().text.includes("ESCRITA-PELO-AGENTE"));
});

test("CP-04: an unknown, lost or expired session gets the full context", () => {
  const p = proto();
  p.run();
  assert.strictEqual(p.open({ sessionId: "outra" }).incremental, false);
  assert.strictEqual(p.open({ instruction: "instrucao nova" }).incremental, false);
  const lost = p.open();
  assert.ok(lost.restart().includes("HOME-ORIGINAL"));
  for (let i = 0; i < MAX_DELTAS; i += 1) assert.strictEqual(p.run().incremental, true);
  assert.strictEqual(p.run().incremental, false);
});

test("CP-05: a cited screen that was never sent whole goes whole, once", () => {
  const p = proto();
  assert.ok(!p.run().text.includes("FIM-DA-TELA"), "clipped on the first message");
  const prompt = 'ajuste <contexto-elemento arquivo="screens/lista.html">';
  assert.ok(p.run({ prompt }).text.includes("FIM-DA-TELA"));
  assert.ok(!p.run({ prompt }).text.includes("FIM-DA-TELA"));
});

test("CP-06: the tool instruction goes once per session", async () => {
  const seen = [];
  const sid = "11111111-2222-3333-4444-555555555555";
  const impl = { stream: (req) => { seen.push(req.prompt); req.onDone({ sessionId: sid, fullText: "ok" }); } };
  const turn = buildEngineModelTurn({ impl, engine: "claude", slug: "p" });
  await turn([{ role: "user", text: "a" }]);
  await turn([{ role: "user", text: "a" }, { role: "model", text: "x" }, { role: "tool", toolResults: [] }]);
  assert.ok(seen[0].startsWith(TOOL_INSTRUCTION));
  assert.ok(seen[1].startsWith(TOOL_REMINDER) && !seen[1].includes(TOOL_INSTRUCTION));
});

test("CP-07: a failed run does not count as sent", () => {
  const p = proto();
  p.open().commit(); // no context was built: nothing is remembered
  assert.strictEqual(p.run().incremental, false);
  const s = p.open();
  s.context();
  s.forget();
  assert.strictEqual(p.run().incremental, false);
});

test("CP-07: a cancelled run is forgotten even when the loop reports it as completed", () => {
  const p = proto();
  p.run();
  const s = p.open();
  s.context();
  s.settle("completed", true);
  assert.strictEqual(p.run().incremental, false);
  const ok = p.open();
  ok.context();
  ok.settle("completed", false);
  assert.strictEqual(p.run().incremental, true);
});
