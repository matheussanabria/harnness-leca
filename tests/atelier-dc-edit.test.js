const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { annotateSource, scanElements } = require("../ui/server/services/dc-source.service");
const { resolveNodeTraceability } = require("../ui/server/services/prototype-traceability.service");
const { previewPrototypeEdit, applyPrototypeEdit } = require("../ui/server/services/prototype-editor.service");
const { buildProtoContext } = require("../ui/server/services/atelier-proto-context.service");
const { executeAtelierTool } = require("../ui/server/services/atelier-tools.service");
const { parseToolTags } = require("../ui/server/services/atelier-tool-tags.service");
const History = require("../ui/server/services/prototype-history.service");

const TEMPLATE = `<div style="padding:4px">
  <sc-for list="{{ cars }}" as="c">
    <h2 style="color:{{ c.color }};margin:0">Oferta</h2>
  </sc-for>
  <img src="a.png">
</div>
`;

function makeProto() {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "dc-edit-"));
  const dir = path.join(projectDir, "design", "prototypes", "p1");
  for (const sub of ["dc", "screens", "styles"]) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  fs.writeFileSync(path.join(dir, "proto.json"), JSON.stringify({ id: "p1", screens: [{ id: "home" }], metadata: { runtime: "dc" } }));
  fs.writeFileSync(path.join(dir, "dc", "template.html"), TEMPLATE);
  fs.writeFileSync(path.join(dir, "dc", "logic.js"), "class A { go() { return 1; } }\n");
  fs.writeFileSync(path.join(dir, "screens", "home.html"), "<p>placeholder</p>");
  const read = (rel) => fs.readFileSync(path.join(dir, rel), "utf8");
  return { projectDir, dir, read, ctx: { projectDir, protoId: "p1" } };
}

const H2 = "dc-s2-0.0";

test("CP-01: o id renderizado resolve para o elemento do template", () => {
  assert.match(annotateSource(TEMPLATE), /<h2 data-dc-src="2"/);
  assert.doesNotMatch(annotateSource(TEMPLATE), /<sc-for data-dc-src/);
  const { projectDir } = makeProto();
  const trace = resolveNodeTraceability(projectDir, "p1", "home", H2);
  assert.strictEqual(trace.files.screen, "dc/template.html");
  assert.match(trace.outerHtml, /^<h2[\s\S]*Oferta<\/h2>$/);
});

test("CP-02: id antigo pede para recarregar a pré-visualização", () => {
  const { projectDir } = makeProto();
  assert.throws(() => resolveNodeTraceability(projectDir, "p1", "home", "dc-90-1.0.1.0.1"), /Recarregue a pré-visualização/);
});

test("CP-03: editar texto e estilo grava no template, e o desfazer restaura", () => {
  const { projectDir, read } = makeProto();
  const preview = previewPrototypeEdit(projectDir, "p1", "home", H2, { type: "setText", text: "Destaque" });
  assert.strictEqual(read("dc/template.html"), TEMPLATE);
  History.withHistory(projectDir, "p1", { label: "t" }, () => applyPrototypeEdit(projectDir, "p1", "home", H2, { type: "setText", text: "Destaque" }, preview.fingerprint));
  assert.strictEqual(read("dc/template.html"), TEMPLATE.replace("Oferta", "Destaque"));
  const styled = applyPrototypeEdit(projectDir, "p1", "home", H2, { type: "setStyles", styles: { "font-size": "30px" } });
  assert.ok(read("dc/template.html").includes(`class="${styled.cls}"`));
  assert.ok(read("styles/proto.css").includes("font-size: 30px"));
  History.undoHistory(projectDir, "p1");
  History.undoHistory(projectDir, "p1");
  assert.strictEqual(read("dc/template.html"), TEMPLATE);
});

test("CP-04: não destrói dados dinâmicos nem filhos", () => {
  const { projectDir, read } = makeProto();
  assert.throws(() => applyPrototypeEdit(projectDir, "p1", "home", "dc-s0-0", { type: "setText", text: "x" }), /outros elementos/);
  assert.throws(() => applyPrototypeEdit(projectDir, "p1", "home", H2, { type: "setStyles", styles: { color: "red" } }), /calculado pela lógica/);
  assert.strictEqual(read("dc/template.html"), TEMPLATE);
});

test("CP-05: o agente recebe o fonte do elemento selecionado, não o texto provisório", () => {
  const { projectDir } = makeProto();
  const out = buildProtoContext({ projectDir, protoId: "p1", prompt: `<contexto-elemento node-id="${H2}">` });
  assert.match(out, /Elemento selecionado dc-s2-0\.0/);
  assert.match(out, /Oferta<\/h2>/);
  assert.doesNotMatch(out, /placeholder<\/p>/);
});

test("CP-06: o agente troca um trecho; gravar em screens/ é recusado", async () => {
  const { ctx, read } = makeProto();
  const { toolCalls } = parseToolTags('<tool name="atelier_dc_replace" file="template">\n<<<<<<< FIND\nOferta</h2>\n=======\nNovo</h2>\n>>>>>>> REPLACE\n</tool>');
  const done = await executeAtelierTool(toolCalls[0].name, toolCalls[0].args, ctx);
  assert.ok(done.ok, done.error);
  assert.ok(read("dc/template.html").includes("Novo</h2>"));
  const refused = await executeAtelierTool("atelier_write_screen", { screenId: "home", htmlContent: "<main></main>" }, ctx);
  assert.strictEqual(refused.ok, false);
});

test("CP-07: troca inválida não grava nada", async () => {
  const { ctx, read } = makeProto();
  for (const args of [
    { file: "template", find: "Oferta</h2>", replace: "Oferta" },
    { file: "template", find: "inexistente", replace: "x" },
    { file: "logic", find: "return 1; }", replace: "return (; }" },
  ]) {
    assert.strictEqual((await executeAtelierTool("atelier_dc_replace", args, ctx)).ok, false);
  }
  assert.strictEqual(read("dc/template.html"), TEMPLATE);
  assert.strictEqual(scanElements(read("dc/template.html")).filter((e) => !e.closed).length, 0);
});
