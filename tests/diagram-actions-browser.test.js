// @ts-check
// EP-21.14: the text every action produces must be valid for the REAL Mermaid (the app's own validateDiagram in headless
// Chrome). Two diagrams are built only with actions, validating after each step, including the labels that broke the
// prototype of 21.04: accents, parentheses and quotes.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { createMermaidValidator } = require("../tools/lib/canvas-probe/mermaid-validator");

const actions = () => import(pathToFileURL(path.join(__dirname, "..", "ui/web/src/features/diagram/actions/index.ts")).href);
let validator;
test.before(async () => {
  try { validator = await createMermaidValidator(); } catch { /* no browser: every test skips */ }
});
test.after(async () => { try { await validator?.close(); } catch { /* already gone */ } });

/** Runs one action by id with the form defaults overridden by `values`; the result must be ok and valid. */
async function step(text, id, values) {
  const { actionsFor, initialValues } = await actions();
  const spec = ["sequence", "er"].flatMap((type) => actionsFor(type)).find((a) => a.id === id);
  const result = spec.run(text, { ...initialValues(spec, text), ...values });
  assert.equal(result.ok, true, `${id}: ${result.message}`);
  const checked = await validator.validate(result.text);
  assert.equal(checked.ok, true, `${id} produced invalid Mermaid (${checked.message}):\n${result.text}`);
  return result;
}

test("a sequence diagram built only with actions stays valid at every step", async (t) => {
  if (!validator) return t.skip("no browser available");
  let text = "sequenceDiagram\n";
  const run = async (id, values) => (text = (await step(text, id, values)).text);
  await run("sequence.participant", { name: "Usuário", kind: "actor" });
  await run("sequence.participant", { name: "App (web)", kind: "participant" });
  await run("sequence.participant", { name: "Servidor de autenticação", kind: "participant" });
  assert.match(text, /\n {2}actor Usuario as Usuário\n/);
  await run("sequence.message", { from: "Usuario", to: "AppWeb", label: "Informa e-mail e senha (login)", arrow: "call" });
  await run("sequence.message", { from: "AppWeb", to: "ServidorDeAutenticacao", label: "Valida credenciais; gera token", arrow: "call" });
  await run("sequence.message", { from: "ServidorDeAutenticacao", to: "AppWeb", label: "Token válido por 15 min", arrow: "reply" });
  await run("sequence.message", { from: "AppWeb", to: "Usuario", label: "Mostra a tela inicial", arrow: "async" });
  await run("sequence.note", { side: "over", a: "AppWeb", b: "ServidorDeAutenticacao", text: "Comunicação protegida (TLS)" });
  await run("sequence.block", { kind: "alt", label: "Senha incorreta", count: "2", elseLabel: "Senha correta", elseCount: "1" });
  await run("sequence.block", { kind: "loop", label: "Até 3 tentativas", count: "4" }); // the alt block counts as one item, plus three messages
  assert.match(text, /\n {2}loop Até 3 tentativas\n {4}Usuario->>AppWeb/);
  assert.match(text, /\n {4}alt Senha incorreta\n/, "the alt block is now inside the loop");
  assert.match(text, /^sequenceDiagram\n/);
  assert.ok((await validator.validate(text)).ok);
});

test("an ER diagram built only with actions stays valid, with accents, quotes and keys", async (t) => {
  if (!validator) return t.skip("no browser available");
  let text = "erDiagram\n";
  const run = async (id, values) => (text = (await step(text, id, values)).text);
  await run("er.entity", { name: "CLIENTE", attributes: "int id PK\nstring nome\nstring e-mail UK" });
  await run("er.entity", { name: "PEDIDO", attributes: "int id PK\ndate data_criação\nint cliente_id FK" });
  await run("er.entity", { name: "Ordem de serviço" });
  await run("er.attribute", { entity: "Ordem de serviço", type: "string", name: "descrição", key: "", comment: "Texto livre (até 500 caracteres)" });
  await run("er.attribute", { entity: "PEDIDO", type: "varchar(30)", name: "situação", key: "", comment: 'Pode ser "aberto" ou "pago"' });
  await run("er.relationship", { from: "CLIENTE", to: "PEDIDO", perFrom: "zeroMany", perTo: "one", label: "faz", identifying: "yes" });
  await run("er.relationship", { from: "PEDIDO", to: "Ordem de serviço", perFrom: "zeroOne", perTo: "oneMany", label: "gera (se houver defeito)", identifying: "no" });
  await run("er.relationship", { from: "CLIENTE", to: "CLIENTE", perFrom: "zeroMany", perTo: "zeroOne", label: 'indica "amigos"', identifying: "no" });
  assert.match(text, /"Ordem de serviço" \{/);
  assert.match(text, /date data_criacao/, "the accent in the attribute name was adjusted, not rejected by Mermaid");
  assert.ok((await validator.validate(text)).ok);
});

test("an action refused for a bad value changes nothing and a hand edit between actions stays valid", async (t) => {
  if (!validator) return t.skip("no browser available");
  const { actionsFor, initialValues } = await actions();
  const base = "sequenceDiagram\n  participant A\n  participant B\n  A->>B: oi\n";
  const message = actionsFor("sequence").find((a) => a.id === "sequence.message");
  const refused = message.run(base, { ...initialValues(message, base), label: "" });
  assert.equal(refused.ok, false);
  const handEdited = `${base}  B-->>A: escrito à mão\n`;
  const next = await step(handEdited, "sequence.message", { from: "A", to: "B", label: "depois da edição" });
  assert.ok(next.text.includes("escrito à mão") && next.text.includes("depois da edição"), "the hand-written line is still there");
});