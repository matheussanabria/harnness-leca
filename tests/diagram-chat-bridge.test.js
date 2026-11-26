// @ts-check
// EP-21.05, legacy side of the diagram chat: <diagram> extraction, prompt rules, the apply event and the split of the
// canvas chat bridge into one module per kind. The island side (validation, append rule, review) is in diagram-chat-island.test.js.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const target = new EventTarget();
// @ts-ignore
globalThis.window = target;
// @ts-ignore
globalThis.document = { getElementById: () => null };

const ROOT = path.join(import.meta.dirname, "..");
const bridge = await import("../ui/public/js/modules/canvas-chat-bridge.js");
const { diagramKind, extractDiagramBlocks, explainDiagramReply } = await import("../ui/public/js/modules/canvas-chat-kinds/diagram.js");
const { CANVAS_APPLY_EVENT, CANVAS_STATE_EVENT } = bridge;

const state = (extra = {}) => ({ boardId: "d1", kind: "diagram", title: "Pedidos", selectedId: "", selectedText: "", outline: "erDiagram\n  CLIENTE ||--o{ PEDIDO : faz", ...extra });
const publish = (detail) => target.dispatchEvent(new CustomEvent(CANVAS_STATE_EVENT, { detail }));
const received = (run) => {
  const events = [];
  const listener = (event) => events.push(/** @type {CustomEvent} */ (event).detail);
  target.addEventListener(CANVAS_APPLY_EVENT, listener);
  run();
  target.removeEventListener(CANVAS_APPLY_EVENT, listener);
  return events;
};

test("CP-01 <diagram> blocks: a block without a mode is a complete diagram, append must be explicit, fences are stripped", () => {
  const answer = [
    'Acrescentei a entidade.',
    '<diagram mode="append">',
    '```mermaid',
    '  PRODUTO ||--o{ ITEM : tem',
    '```',
    '</diagram>',
    '<diagram>',
    'erDiagram',
    '  A ||--|| B : x',
    '</diagram>',
    '<DIAGRAM mode = "REPLACE">flowchart TD\n  A --> B</DIAGRAM>',
    '<diagram mode="append">   </diagram>',
  ].join("\n");
  const blocks = extractDiagramBlocks(answer);
  assert.deepEqual(blocks.map((b) => b.mode), ["append", "replace", "replace"]);
  assert.equal(blocks[0].body, "  PRODUTO ||--o{ ITEM : tem", "the fence lines are gone, the indentation stays");
  assert.deepEqual(extractDiagramBlocks("sem bloco"), []);
  const many = Array.from({ length: 5 }, (_, i) => `<diagram>erDiagram\n  A${i} ||--|| B : x</diagram>`).join("\n");
  assert.equal(extractDiagramBlocks(many).length, 3, "at most three blocks");
  assert.equal(extractDiagramBlocks(`<diagram>${"x".repeat(30000)}</diagram>`)[0].body.length, 20000, "each block is capped");
});

test("CP-02 a replace block supersedes the blocks before it", () => {
  const blocks = extractDiagramBlocks('<diagram mode="append">a</diagram><diagram mode="replace">b</diagram><diagram mode="append">c</diagram>');
  assert.deepEqual(bridge.dropSupersededBlocks(blocks, "replace").map((b) => b.body), ["b", "c"]);
  assert.equal(diagramKind.replacing, "replace");
});

test("CP-03 the diagram prompt teaches the supported types, the quotes rule and replace versus append", () => {
  bridge.setCanvasChatContext({ kind: "diagram", slug: "demo" });
  publish(state());
  const first = bridge.wrapCanvasPrompt("Crie um ER de pedidos");
  assert.match(first, /<diagram mode="replace">/);
  for (const type of ["flowchart", "sequenceDiagram", "classDiagram", "stateDiagram-v2", "erDiagram", "gantt"]) assert.ok(first.includes(type), type);
  assert.match(first, /entre aspas/);
  assert.match(first, /mode="append" só acrescenta/);
  assert.match(first, /a pessoa vai revisar o antes e o depois/);
  assert.match(first, /Diagrama atual "Pedidos":\nerDiagram\n {2}CLIENTE/);
  assert.match(first, /Pedido do usuário:\nCrie um ER de pedidos$/);
  const resumed = bridge.wrapCanvasPrompt("acrescente PRODUTO", { resumed: true });
  assert.match(resumed, /^Lembrete do editor de Diagramas: .*<diagram mode="replace\|append">/);
  assert.match(resumed, /\n\nPedido do usuário:\nacrescente PRODUTO$/);
  publish(state({ outline: "erDiagram\n  A ||--|| B : x" }));
  assert.match(bridge.wrapCanvasPrompt("e agora?", { resumed: true }), /^O diagrama mudou desde a última mensagem\.\nDiagrama atual "Pedidos":/);
});

test("CP-04 the apply event carries the blocks, the board id and the model's own explanation", () => {
  bridge.setCanvasChatContext({ kind: "diagram", slug: "demo" });
  publish(state());
  const events = received(() => {
    bridge.applyCanvasReply('Troquei o tipo da relação para "muitos".\n<diagram mode="replace">\nerDiagram\n  A }o--o{ B : x\n</diagram>\nSe preferir, volto atrás.');
    bridge.applyCanvasReply("Só conversa, sem bloco.");
  });
  assert.equal(events.length, 1);
  assert.equal(events[0].boardId, "d1");
  assert.equal(events[0].kind, "diagram");
  assert.deepEqual(events[0].blocks, [{ mode: "replace", body: "erDiagram\n  A }o--o{ B : x" }]);
  assert.equal(events[0].explanation, 'Troquei o tipo da relação para "muitos". Se preferir, volto atrás.');
  assert.equal(explainDiagramReply("<diagram>erDiagram</diagram>"), "", "no words around the block: no explanation");
  assert.ok(explainDiagramReply("palavra ".repeat(200)).length <= 600);
});

test("CP-04 with another kind of board open nothing reaches a diagram, and a flow (no state published) is left alone", () => {
  bridge.setCanvasChatContext({ kind: "diagram", slug: "demo" });
  publish(null);
  assert.equal(bridge.wrapCanvasPrompt("oi"), "oi", "a flow board publishes no state: the text goes through untouched");
  assert.deepEqual(received(() => bridge.applyCanvasReply("<diagram>erDiagram</diagram>")), []);
  publish(state({ kind: "mindmap" }));
  assert.equal(bridge.wrapCanvasPrompt("oi"), "oi", "a state of another kind is ignored");
});

test("CP-05 the older kinds keep their exact apply event: no explanation field", () => {
  bridge.setCanvasChatContext({ kind: "mindmap", slug: "demo" });
  publish({ boardId: "m1", title: "Plano", selectedId: "n1", selectedText: "", outline: "- Plano" });
  const [mind] = received(() => bridge.applyCanvasReply('<mindmap parent="root">\n- A\n</mindmap>'));
  assert.deepEqual(Object.keys(mind).sort(), ["blocks", "boardId", "kind"]);
  bridge.setCanvasChatContext({ kind: "board", slug: "demo" });
  publish({ boardId: "q1", kind: "board", title: "Fluxo", selectedId: "", selectedText: "", outline: "x" });
  const [board] = received(() => bridge.applyCanvasReply('<board mode="replace">\nflowchart TD\n  A --> B\n</board>'));
  assert.deepEqual(Object.keys(board).sort(), ["blocks", "boardId", "kind"]);
  assert.equal(board.kind, "board");
});

test("CP-06 the bridge is generic and small, and every kind has its own module", () => {
  const lines = (file) => fs.readFileSync(path.join(ROOT, "ui/public/js/modules", file), "utf8").split("\n").length;
  assert.ok(lines("canvas-chat-bridge.js") < 150, "the generic bridge stays under 150 lines");
  for (const kind of ["mindmap", "board", "diagram", "carousel", "shared"]) {
    assert.ok(fs.existsSync(path.join(ROOT, `ui/public/js/modules/canvas-chat-kinds/${kind}.js`)), `${kind}.js`);
    assert.ok(lines(`canvas-chat-kinds/${kind}.js`) <= 250, `${kind}.js stays under 250 lines`);
  }
  const bridgeSource = fs.readFileSync(path.join(ROOT, "ui/public/js/modules/canvas-chat-bridge.js"), "utf8");
  assert.equal(/<mindmap|<board|<diagram|<carrossel/.test(bridgeSource.replace(/\/\/.*$/gm, "")), false, "no kind-specific prompt text left in the generic bridge");
});