// EP-33.04 and 33.05: per-agent memory, isolation between projects, secret refusal and the lesson queue.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-agent-memory-"));
process.env.HARNESS_ROOT = TMP;
const DAI = path.join(TMP, "dai");
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const agentMd = (dir, id) => put(path.join(dir, id, "AGENT.md"), `# ${id}\n\nDoes things.\n`);
agentMd(path.join(DAI, ".agents"), "frontend-engineer");
for (const p of ["alfa", "beta"]) fs.mkdirSync(path.join(TMP, "projects", p), { recursive: true });
agentMd(path.join(TMP, "projects", "alfa", "agents"), "only-alfa");

const scope = require("../tools/lib/memory/agent-scope");
const lessons = require("../tools/lib/memory/lessons");
const { resolveLayers } = require("../tools/lib/layers/resolve");
const { runAgent } = require("../tools/lib/memory/agent-cli");

const FE = "frontend-engineer";
const KEY = `AKIA${"ABCDEFGHIJKLMNOP"}`;
const item = (name, description) => ({ name, description, type: "reference", body: "" });
const save = (slug, it, agentId = FE) => scope.saveAgentMemory({ slug, agentId, item: it, daiPath: DAI });
const recall = (slug, agentId = FE) => scope.recallAgentMemory({ slug, agentId, daiPath: DAI });
const propose = (name, description, slug = "alfa", agentId = FE) => lessons.proposeLesson({ slug, agentId, name, description, daiPath: DAI });

test("EP-33 CP-05: an item stays in the project where it was saved", () => {
  save("alfa", item("grid", "Tela de pedidos usa grade de doze colunas"));
  assert.deepEqual(recall("alfa").project.map((i) => i.name), ["grid"]);
  assert.deepEqual(recall("beta").project, []);
  assert.match(fs.readFileSync(path.join(TMP, "projects", "alfa", "agents", FE, "memory.md"), "utf8"), /grid/);
});

test("EP-33 CP-06: the same name in two projects keeps two texts", () => {
  save("alfa", item("theme", "Tema escuro como padrao"));
  save("beta", item("theme", "Tema claro como padrao"));
  const text = (slug) => recall(slug).project.find((i) => i.name === "theme").description;
  assert.equal(text("alfa"), "Tema escuro como padrao");
  assert.equal(text("beta"), "Tema claro como padrao");
});

test("EP-33 CP-07: a secret is refused, not echoed and not written", () => {
  assert.throws(() => save("beta", item("key", `chave ${KEY}`)), (e) => e.code === 3 && !e.message.includes(KEY));
  assert.ok(!recall("beta").project.some((i) => i.name === "key"));
});

test("EP-33 CP-08: unknown agents and unsafe paths are refused", () => {
  assert.throws(() => save("alfa", item("a", "x"), "ghost"), /desconhecido/);
  assert.throws(() => save("alfa", item("a", "x"), "../beta"), /inválido/);
  assert.throws(() => save("..", item("a", "x")), /projeto não encontrado/);
  assert.throws(() => save("alfa", item("../../escape", "x")), /kebab/);
  assert.throws(() => save("alfa", { ...item("a", "x"), type: "../.." }), /type/);
  assert.ok(!fs.existsSync(path.join(TMP, "projects", "alfa", "agents", "ghost")));
});

test("EP-33 CP-09: a memory folder neither creates nor shadows an agent", () => {
  const found = resolveLayers("alfa", { daiPath: DAI }).items.filter((i) => i.kind === "agent" && i.id === FE);
  assert.deepEqual(found.map((i) => [i.layer, i.overrides]), [["dai", []]]);
});

test("EP-33 CP-10: a pending lesson does not cross projects", () => {
  propose("a11y", "Conferir foco visivel em todo dialogo");
  assert.deepEqual(recall("beta").craft, []);
  assert.deepEqual(recall("alfa").craft, []);
});

test("EP-33 CP-11: the approved text is what another project recalls", () => {
  const lesson = propose("loading", "Mostrar carregamento");
  assert.equal(lesson.warnsProjectName, false);
  lessons.approveLesson({ agentId: FE, id: lesson.id, description: "Mostrar carregamento, erro e vazio" });
  assert.deepEqual(recall("beta").craft.map((i) => i.description), ["Mostrar carregamento, erro e vazio"]);
});

test("EP-33 CP-12: a rejected lesson stays in the history only", () => {
  const lesson = propose("noise", "Sempre usar animacao");
  lessons.rejectLesson({ agentId: FE, id: lesson.id });
  assert.equal(lessons.listLessons(FE).find((l) => l.id === lesson.id).status, "rejected");
  assert.ok(!recall("beta").craft.some((i) => i.name === "noise"));
});

test("EP-33 CP-13: a secret typed while editing is refused and the lesson stays pending", () => {
  const lesson = propose("deploy-note", "Nota de entrega");
  assert.throws(() => lessons.approveLesson({ agentId: FE, id: lesson.id, body: KEY }), (e) => e.code === 3);
  assert.equal(lessons.listLessons(FE).find((l) => l.id === lesson.id).status, "pending");
  assert.throws(() => propose("leak", `chave ${KEY}`), /segredo/);
});

test("EP-33 CP-14: a project agent has no craft", () => {
  assert.throws(() => propose("x", "Qualquer licao", "alfa", "only-alfa"), /não tem ofício/);
  assert.deepEqual(recall("alfa", "only-alfa").craft, []);
});

test("EP-33 CP-15: a decided lesson is not decided again", () => {
  const lesson = propose("once", "Decidir uma vez so no projeto alfa");
  assert.equal(lesson.warnsProjectName, true);
  lessons.rejectLesson({ agentId: FE, id: lesson.id });
  assert.throws(() => lessons.approveLesson({ agentId: FE, id: lesson.id }), /já decidida/);
  assert.throws(() => lessons.rejectLesson({ agentId: FE, id: "../x" }), /inválido/);
});

test("EP-33: the CLI saves and proposes, and refuses a secret with code 3", () => {
  const out = [];
  const io = { log: (m) => out.push(m) };
  const args = (name, description) => ["--agent", FE, "--project", "beta", "--name", name, "--description", description];
  runAgent("save", args("cli", "Gravado pela linha de comando"), io, { daiPath: DAI });
  runAgent("propose", args("cli-lesson", "Licao vinda da linha de comando"), io, { daiPath: DAI });
  assert.match(out[0], /^criado /);
  assert.match(out[1], /^pendente [0-9a-f]{12} /);
  assert.throws(() => runAgent("save", args("k", KEY), io, { daiPath: DAI }), (e) => e.code === 3);
});

test("EP-33: an approved lesson is never lost, blocked by a similar one or replaced unannounced", () => {
  const hash = propose("hash", "Chamado #12 ensinou a validar datas");
  lessons.approveLesson({ agentId: FE, id: hash.id });
  assert.equal(recall("beta").craft.find((i) => i.name === "hash").description, "Chamado #12 ensinou a validar datas");
  const approve = (l) => lessons.approveLesson({ agentId: FE, id: l.id });
  approve(propose("erro-a", "Toda lista precisa de estado de erro visivel"));
  approve(propose("erro-b", "Toda lista precisa de estado de erro visivel sempre"));
  assert.ok(["erro-a", "erro-b"].every((n) => recall("beta").craft.some((i) => i.name === n)));
  const again = propose("erro-a", "Texto novo para a mesma licao");
  assert.equal(lessons.listLessons(FE).find((l) => l.id === again.id).replaces, "Toda lista precisa de estado de erro visivel");
});

test("EP-33: an agent that only has memory can still be defined in the project", () => {
  const { createItem } = require("../tools/lib/layers/writer");
  save("beta", item("kept", "Memoria que permanece"));
  createItem({ slug: "beta", kind: "agent", id: FE, description: "Override." });
  assert.ok(recall("beta").project.some((i) => i.name === "kept"));
  assert.throws(() => createItem({ slug: "beta", kind: "agent", id: FE }), /Já existe/);
});

test("EP-33: a description with # survives writing and reading an item", () => {
  const { serializeItem, parseItem } = require("../tools/lib/memory/item");
  const meta = { name: "n", description: "PR #42 usa C # e #tag", type: "reference", created: "2026-01-02", updated: "2026-01-02", source: "t" };
  assert.equal(parseItem(serializeItem(meta, "")).meta.description, meta.description);
});
