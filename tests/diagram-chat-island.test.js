// EP-21.05, island side of the diagram chat: event reading, the append rule, the before/after diff, the review plan and
// the repair policy. Pure functions with a fake validator: the real Mermaid check runs in the browser tests.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const feature = (name) => import(pathToFileURL(path.join(__dirname, "..", "ui/web/src/features/diagram", name)).href);

const ER = "erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n";
const detail = (extra = {}) => ({ boardId: "d1", kind: "diagram", blocks: [{ mode: "replace", body: ER }], explanation: "Criei o ER.", ...extra });

test("CP-07 the apply event is read defensively: another board, another kind or a malformed block is ignored whole", async () => {
  const { readApplyEvent } = await feature("chatBlocks.ts");
  assert.deepEqual(readApplyEvent(detail(), "d1"), { blocks: [{ mode: "replace", body: ER }], explanation: "Criei o ER." });
  assert.equal(readApplyEvent(detail(), "other"), null);
  assert.equal(readApplyEvent(detail({ kind: "mindmap" }), "d1"), null);
  assert.equal(readApplyEvent(detail({ blocks: [] }), "d1"), null);
  assert.equal(readApplyEvent(detail({ blocks: [{ mode: "replace", body: "x" }, { mode: "new", body: "y" }] }), "d1"), null, "one bad block voids the event");
  assert.equal(readApplyEvent(detail({ blocks: [{ mode: "append", body: 5 }] }), "d1"), null);
  assert.equal(readApplyEvent(null, "d1"), null);
  assert.equal(readApplyEvent("nope", "d1"), null);
  assert.equal(readApplyEvent(detail({ explanation: 7 }), "d1").explanation, "", "a bad explanation is dropped, not fatal");
});

test("CP-08 append grows flowchart, sequence, class and ER text; the other types fall back to replace with a note", async () => {
  const { applyBlocks } = await feature("chatBlocks.ts");
  const add = (current, body, mode = "append") => applyBlocks(current, [{ mode, body }]);

  const flow = add("flowchart TD\n  A --> B\n", "  B --> C\n");
  assert.equal(flow.source, "flowchart TD\n  A --> B\n  B --> C\n");
  assert.deepEqual(flow.notes, []);
  assert.equal(add("sequenceDiagram\n  A->>B: oi\n", "  B-->>A: olá").source, "sequenceDiagram\n  A->>B: oi\n  B-->>A: olá\n");
  assert.equal(add("classDiagram\n  class A\n", "  class B\n").source, "classDiagram\n  class A\n  class B\n");
  assert.equal(add(ER, '  PEDIDO ||--|{ ITEM : "contém"\r\n').source, `${ER}  PEDIDO ||--|{ ITEM : "contém"\n`, "CRLF is normalized");

  const state = add("stateDiagram-v2\n  [*] --> A\n", "stateDiagram-v2\n  [*] --> B\n");
  assert.equal(state.source, "stateDiagram-v2\n  [*] --> B\n", "stateDiagram has no append: the block replaces");
  assert.match(state.notes[0], /stateDiagram-v2 não aceita acrescentar linhas/);
  assert.match(add("gantt\n  title X\n", "  Tarefa :a1, 2025-01-01, 2d").notes[0], /gantt não aceita acrescentar linhas/);

  const repeated = add(ER, "erDiagram\n  PRODUTO ||--o{ ITEM : tem\n");
  assert.equal(repeated.source, `${ER}  PRODUTO ||--o{ ITEM : tem\n`, "a repeated header is dropped");
  assert.match(repeated.notes[0], /cabeçalho repetido/);
  const other = add(ER, "flowchart TD\n  A --> B\n");
  assert.equal(other.source, "flowchart TD\n  A --> B\n", "a block of another type is a whole diagram: it replaces");
  assert.match(other.notes[0], /outro tipo/);
  assert.equal(add("", "erDiagram\n  A ||--|| B : x").source, "erDiagram\n  A ||--|| B : x\n", "append into an empty diagram is a replace");
  assert.equal(add("%% só comentário\n", "erDiagram\n  A ||--|| B : x").source, "erDiagram\n  A ||--|| B : x\n");
});

test("CP-08 blocks apply in order: a replace followed by an append builds on the replaced text", async () => {
  const { applyBlocks } = await feature("chatBlocks.ts");
  const out = applyBlocks("flowchart TD\n  X --> Y\n", [
    { mode: "replace", body: "flowchart LR\n  A --> B" },
    { mode: "append", body: "  B --> C" },
  ]);
  assert.equal(out.source, "flowchart LR\n  A --> B\n  B --> C\n");
});

test("CP-09 the line diff marks additions, removals and numbers both sides", async () => {
  const { lineDiff } = await feature("lineDiff.ts");
  const result = lineDiff("a\nb\nc\nd\n", "a\nB\nc\nd\ne\n");
  assert.deepEqual(result.rows.map((r) => `${r.op}:${r.text}`), ["same:a", "del:b", "add:B", "same:c", "same:d", "add:e"]);
  assert.deepEqual([result.added, result.removed], [2, 1]);
  assert.deepEqual(result.rows.map((r) => [r.before, r.after]), [[1, 1], [2, undefined], [undefined, 2], [3, 3], [4, 4], [undefined, 5]]);
  const same = lineDiff(ER, ER);
  assert.deepEqual([same.added, same.removed, same.rows.length], [0, 0, 2]);
  assert.deepEqual(lineDiff("", "x\ny\n").rows.map((r) => r.op), ["add", "add"]);
  assert.deepEqual(lineDiff("x\ny\n", "").rows.map((r) => r.op), ["del", "del"]);
  assert.deepEqual(lineDiff("a\r\nb\r\n", "a\nb\n").rows.map((r) => r.op), ["same", "same"], "line endings do not show as changes");
});

test("CP-09 the diff always rebuilds the new text, also past the exact-edit cap, and a big near-identical diagram is fast", async () => {
  const { lineDiff, MAX_EDITS } = await feature("lineDiff.ts");
  const lines = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const rebuild = (rows, keep) => rows.filter((r) => keep.includes(r.op)).map((r) => r.text);
  const before = lines(3000, (i) => `  N${i} --> N${i + 1}`).join("\n");
  const after = lines(3000, (i) => (i % 700 === 350 ? `  X${i} --> Y${i}` : `  N${i} --> N${i + 1}`)).join("\n");
  const started = Date.now();
  const near = lineDiff(before, after);
  assert.ok(Date.now() - started < 500, "the cost follows the number of edits, not the size of the file");
  assert.deepEqual(rebuild(near.rows, ["same", "add"]), after.split("\n"));
  assert.deepEqual(rebuild(near.rows, ["same", "del"]), before.split("\n"));
  assert.deepEqual([near.added, near.removed], [4, 4], "exactly the four edited lines, not a coarse block");

  const a = lines(MAX_EDITS + 100, (i) => `a${i}`);
  const b = lines(MAX_EDITS + 100, (i) => `b${i}`);
  const big = lineDiff(a.join("\n"), b.join("\n"));
  assert.deepEqual([big.removed, big.added], [a.length, b.length], "past the cap: one removal block, one addition block");
  assert.deepEqual(rebuild(big.rows, ["same", "add"]), b);
});

test("CP-10 the review plan validates the new text and compares it with the open one", async () => {
  const { planReview } = await feature("chatReview.ts");
  const event = { blocks: [{ mode: "append", body: "  PRODUTO ||--o{ ITEM : tem" }], explanation: "Acrescentei PRODUTO." };
  const seen = [];
  const ok = async (source) => (seen.push(source), { ok: true, type: "er" });
  const plan = await planReview(ER, event, ok);
  assert.equal(plan.status, "ready");
  assert.equal(plan.after, `${ER}  PRODUTO ||--o{ ITEM : tem\n`);
  assert.deepEqual([plan.added, plan.removed, plan.unchanged, plan.repair], [1, 0, false, false]);
  assert.equal(plan.explanation, "Acrescentei PRODUTO.");
  assert.deepEqual(seen, [plan.after], "the validator saw exactly the text that would be applied");
  assert.deepEqual(plan.rows.map((r) => r.op), ["same", "same", "add"]);

  const bad = async () => ({ ok: false, line: 3, message: "Linha 3: não esperava ???" });
  const invalid = await planReview(ER, event, bad);
  assert.equal(invalid.status, "invalid");
  assert.deepEqual([invalid.line, invalid.message], [3, "Linha 3: não esperava ???"]);

  const same = await planReview(ER, { blocks: [{ mode: "replace", body: ER }], explanation: "" }, ok);
  assert.equal(same.unchanged, true);
  assert.equal((await planReview(ER, event, ok, "repairing")).repair, true, "an answer after the automatic repair is marked as one");
});

test("CP-11 one automatic repair per answer, then a note; any valid answer resets the policy", async () => {
  const { planReview, nextRepairPhase, repairMessage, giveUpNote } = await feature("chatReview.ts");
  const event = { blocks: [{ mode: "replace", body: "erDiagram\n  A ??? B\n" }], explanation: "Tentei." };
  const invalid = await planReview(ER, event, async () => ({ ok: false, line: 2, message: "Linha 2: símbolo inválido" }));
  const valid = await planReview(ER, event, async () => ({ ok: true, type: "er" }));

  assert.deepEqual(nextRepairPhase("idle", invalid), { phase: "repairing", ask: true }, "first invalid answer: ask the model once");
  assert.deepEqual(nextRepairPhase("repairing", invalid), { phase: "idle", ask: false }, "invalid again: give up");
  assert.deepEqual(nextRepairPhase("repairing", valid), { phase: "idle", ask: false }, "repaired: back to normal");
  assert.deepEqual(nextRepairPhase("idle", valid), { phase: "idle", ask: false });

  const message = repairMessage(invalid);
  assert.match(message, /não passou na validação do Mermaid \(linha 2\): Linha 2: símbolo inválido/);
  assert.match(message, /Diagrama enviado:\nerDiagram\n {2}A \?\?\? B\n/);
  assert.match(message, /<diagram mode="replace"> contendo o diagrama COMPLETO/);
  assert.ok(repairMessage({ ...invalid, after: "x\n".repeat(5000) }).length < 4600, "a huge answer is trimmed in the message");
  assert.equal(giveUpNote(invalid), "A IA não conseguiu corrigir o erro na linha 2: Linha 2: símbolo inválido O diagrama aberto não foi alterado.");
  assert.match(giveUpNote({ ...invalid, line: undefined }), /^A IA não conseguiu corrigir o erro: /);
});

test("CP-09 fuzz: on 400 random pairs the diff rebuilds both sides and is minimal (as many edits as a plain LCS needs)", async () => {
  const { lineDiff } = await feature("lineDiff.ts");
  let seed = 12345;
  const rnd = (n) => (seed = (seed * 1664525 + 1013904223) % 4294967296) % n;
  const lcs = (a, b) => {
    const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    return t[0][0];
  };
  for (let round = 0; round < 400; round += 1) {
    const make = () => Array.from({ length: rnd(13) }, () => "abcd"[rnd(4)]);
    const a = make();
    const b = make();
    const { rows, added, removed } = lineDiff(a.join("\n"), b.join("\n"));
    assert.deepEqual(rows.filter((r) => r.op !== "add").map((r) => r.text), a, `old side, round ${round}`);
    assert.deepEqual(rows.filter((r) => r.op !== "del").map((r) => r.text), b, `new side, round ${round}`);
    assert.equal(added + removed, a.length + b.length - 2 * lcs(a, b), `minimal, round ${round}`);
  }
});
