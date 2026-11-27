// EP-21.14: the pure actions of the Mermaid action panel. Node 24 strips types, so the .ts sources are imported
// directly. The validity of the resulting text under the real Mermaid is in diagram-actions-browser.test.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const dir = path.join(__dirname, "..", "ui", "web", "src", "features", "diagram", "actions");
const load = (name) => import(pathToFileURL(path.join(dir, name)).href);

const SEQ = "sequenceDiagram\n  Cliente->>Loja: Faz o pedido\n  Loja-->>Cliente: Pedido aceito\n";
const ER = 'erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ||--|{ ITEM : "contém"\n';
const lineAt = (text, n) => text.split("\n")[n - 1];

test("CP-01 the participants of the code are read: declared ones with their alias, then the ones that only appear in messages", async () => {
  const { sequenceParticipants } = await load("sequence.ts");
  assert.deepEqual(sequenceParticipants(SEQ), [{ id: "Cliente", label: "Cliente" }, { id: "Loja", label: "Loja" }]);
  const declared = "sequenceDiagram\n  actor U as Usuário\n  participant API\n  U->>+API: pede\n  API-->>-U: ok\n  API-)Fila: envia\n";
  assert.deepEqual(sequenceParticipants(declared), [{ id: "U", label: "Usuário" }, { id: "API", label: "API" }, { id: "Fila", label: "Fila" }]);
});

test("CP-02 add participant: declared after the last declaration, with an id and an alias when the name is not a plain word", async () => {
  const { addParticipant } = await load("sequence.ts");
  const plain = addParticipant(SEQ, { name: "Estoque", kind: "participant" });
  assert.equal(plain.ok, true);
  assert.equal(plain.text, "sequenceDiagram\n  participant Estoque\n  Cliente->>Loja: Faz o pedido\n  Loja-->>Cliente: Pedido aceito\n");
  assert.deepEqual(plain.changedLines, [2]);
  assert.match(plain.explanation, /"participant Estoque" declara Estoque como um participante \(a caixa\)/);

  const accented = addParticipant(plain.text, { name: "Servidor de autenticação", kind: "actor" });
  assert.equal(lineAt(accented.text, 3), "  actor ServidorDeAutenticacao as Servidor de autenticação", "after the previous declaration");
  assert.deepEqual(accented.changedLines, [3]);
  assert.match(accented.explanation, /ator \(o bonequinho\)/);
  assert.match(accented.explanation, /apelido usado nas setas/);

  assert.equal(addParticipant(SEQ, { name: "loja" }).ok, false, "a name that already exists, ignoring case");
  assert.match(addParticipant(SEQ, { name: "   " }).message, /Digite o nome/);
  assert.match(addParticipant("flowchart TD\n  A --> B\n", { name: "X" }).message, /sequenceDiagram/);
  assert.equal(addParticipant(SEQ, { name: "Servidor de autenticação" }).ok, true);
  assert.equal(lineAt(addParticipant("sequenceDiagram\n", { name: "A" }).text, 2), "  participant A", "with no declaration it goes right after the header");
});

test("CP-03 add message: the four arrows, the existing participants only, a semicolon kept as text", async () => {
  const { addMessage } = await load("sequence.ts");
  const arrows = { call: "->>", reply: "-->>", async: "-)", fail: "-x" };
  for (const [arrow, code] of Object.entries(arrows)) {
    const r = addMessage(SEQ, { from: "Loja", to: "Cliente", label: "Texto", arrow });
    assert.equal(lineAt(r.text, 4), `  Loja${code}Cliente: Texto`, arrow);
    assert.deepEqual(r.changedLines, [4]);
  }
  const call = addMessage(SEQ, { from: "Cliente", to: "Loja", label: "Pede  o   token; agora", arrow: "call" });
  assert.equal(lineAt(call.text, 4), "  Cliente->>Loja: Pede o token#59; agora");
  assert.match(call.explanation, /seta cheia: quem envia chama e espera/);
  assert.match(call.explanation, /Cliente envia para Loja/);
  assert.equal(addMessage(SEQ, { from: "Cliente", to: "Fantasma", label: "x" }).ok, false);
  assert.match(addMessage(SEQ, { from: "Cliente", to: "Loja", label: " " }).message, /Digite o texto/);
  assert.equal(addMessage(SEQ, { from: "Cliente", to: "Loja", label: "x", arrow: "bogus" }).text.includes("->>"), true, "an unknown arrow falls back to a call");
  assert.equal(addMessage(`${SEQ}\n\n`, { from: "Cliente", to: "Loja", label: "fim" }).text.startsWith(`${SEQ}  Cliente->>Loja: fim\n`), true, "trailing blank lines do not push it down");
});

test("CP-04 add note: over one or two participants, left of, right of", async () => {
  const { addNote } = await load("sequence.ts");
  assert.equal(lineAt(addNote(SEQ, { side: "over", a: "Loja", text: "Estoque ok" }).text, 4), "  Note over Loja: Estoque ok");
  assert.equal(lineAt(addNote(SEQ, { side: "over", a: "Cliente", b: "Loja", text: "Contrato" }).text, 4), "  Note over Cliente,Loja: Contrato");
  assert.equal(lineAt(addNote(SEQ, { side: "over", a: "Loja", b: "Loja", text: "x" }).text, 4), "  Note over Loja: x", "the same participant twice is one");
  assert.equal(lineAt(addNote(SEQ, { side: "left", a: "Loja", b: "Cliente", text: "x" }).text, 4), "  Note left of Loja: x", "left and right take one participant");
  assert.equal(lineAt(addNote(SEQ, { side: "right", a: "Loja", text: "x" }).text, 4), "  Note right of Loja: x");
  assert.match(addNote(SEQ, { side: "over", a: "Cliente", b: "Loja", text: "x" }).explanation, /ocupando as duas colunas/);
  assert.equal(addNote(SEQ, { side: "over", a: "Nenhum", text: "x" }).ok, false);
  assert.match(addNote(SEQ, { side: "over", a: "Loja", text: "" }).message, /Digite o texto da nota/);
});

test("CP-05 wrap the last messages in a block: loop, and alt with an else; refuses what is not a message", async () => {
  const { wrapLast } = await load("sequence.ts");
  const loop = wrapLast(SEQ, { kind: "loop", label: "Tentar 3 vezes", count: "2" });
  assert.equal(loop.text, "sequenceDiagram\n  loop Tentar 3 vezes\n    Cliente->>Loja: Faz o pedido\n    Loja-->>Cliente: Pedido aceito\n  end\n");
  assert.deepEqual(loop.changedLines, [2, 3, 4, 5]);
  assert.match(loop.explanation, /"loop Tentar 3 vezes" abre um bloco que vai até o "end"/);

  const alt = wrapLast(SEQ, { kind: "alt", label: "Pagamento aprovado", count: "2", elseLabel: "Recusado", elseCount: "1" });
  assert.equal(alt.text, "sequenceDiagram\n  alt Pagamento aprovado\n    Cliente->>Loja: Faz o pedido\n  else Recusado\n    Loja-->>Cliente: Pedido aceito\n  end\n");
  assert.match(alt.explanation, /O "else Recusado" separa o segundo caminho/);
  const noElse = wrapLast(SEQ, { kind: "alt", label: "x", count: "2", elseLabel: "y", elseCount: "2" });
  assert.equal(noElse.text.includes("else"), false, "an else that would leave the first branch empty is ignored");

  assert.match(wrapLast(SEQ, { kind: "loop", label: "x", count: "5" }).message, /Não há 5 itens/);
  assert.match(wrapLast("sequenceDiagram\n  participant A\n", { kind: "loop", label: "x", count: "1" }).message, /Não há 1 itens/, "a declaration is not an item");
  assert.match(wrapLast(SEQ, { kind: "loop", label: "x", count: "0" }).message, /de 1 a 20/);
  assert.match(wrapLast(SEQ, { kind: "loop", label: "", count: "1" }).message, /Digite a condição/);
  assert.match(wrapLast(SEQ, { kind: "while", label: "x", count: "1" }).message, /tipo de bloco/);
  const around = wrapLast(loop.text, { kind: "opt", label: "Só se houver rede", count: "1" });
  assert.equal(around.text, "sequenceDiagram\n  opt Só se houver rede\n    loop Tentar 3 vezes\n      Cliente->>Loja: Faz o pedido\n      Loja-->>Cliente: Pedido aceito\n    end\n  end\n", "a whole block counts as one item and can be wrapped");
  assert.deepEqual(around.changedLines, [2, 3, 4, 5, 6, 7]);
  const altInLoop = wrapLast(alt.text, { kind: "loop", label: "Até 3 vezes", count: "1" });
  assert.match(altInLoop.text, /^sequenceDiagram\n {2}loop Até 3 vezes\n {4}alt Pagamento aprovado\n {6}Cliente->>Loja: Faz o pedido\n {4}else Recusado\n {6}Loja-->>Cliente: Pedido aceito\n {4}end\n {2}end\n$/);
  const mixed = wrapLast(`${loop.text}  Cliente->>Loja: Depois\n`, { kind: "alt", label: "Deu certo", count: "2", elseLabel: "Deu errado", elseCount: "1" });
  assert.match(mixed.text, /alt Deu certo\n {4}loop Tentar 3 vezes\n[\s\S]*\n {4}end\n {2}else Deu errado\n {4}Cliente->>Loja: Depois\n {2}end\n$/, "the block is the first branch, the message the else");
  const noMatch = wrapLast("sequenceDiagram\n  Cliente->>Loja: x\n  end\n", { kind: "loop", label: "x", count: "1" });
  assert.equal(noMatch.ok, false, "an end with no opener is not wrapped");
  const nested = wrapLast(`${SEQ}  Cliente->>Loja: Mais um\n`, { kind: "opt", label: "Só se houver", count: "1" });
  assert.equal(nested.text.endsWith("  opt Só se houver\n    Cliente->>Loja: Mais um\n  end\n"), true);
});

test("CP-06 the entities of the code: relationships, blocks, quoted names and lone names; attributes are not entities", async () => {
  const { erEntities } = await load("er.ts");
  assert.deepEqual(erEntities(ER), ["CLIENTE", "PEDIDO", "ITEM"]);
  const rich = 'erDiagram\n  "Ordem de serviço" ||--o{ ITEM : tem\n  CLIENTE {\n    int id PK\n    string nome\n  }\n  SOLTA\n  %% comentário\n';
  assert.deepEqual(erEntities(rich), ["Ordem de serviço", "ITEM", "CLIENTE", "SOLTA"]);
});

test("CP-07 add entity: with attributes and keys, a quoted name, adjusted attribute names, and the errors", async () => {
  const { addEntity } = await load("er.ts");
  const withAttrs = addEntity(ER, { name: "PRODUTO", attributes: "int id PK\nstring nome\nstring código_barras UK \"EAN 13\"\n" });
  assert.equal(withAttrs.ok, true);
  assert.equal(withAttrs.text, `${ER}  PRODUTO {\n    int id PK\n    string nome\n    string codigo_barras UK "EAN 13"\n  }\n`);
  assert.deepEqual(withAttrs.changedLines, [4, 5, 6, 7, 8]);
  assert.match(withAttrs.explanation, /declara a entidade PRODUTO/);
  assert.match(withAttrs.explanation, /não aceita acentos em atributos/);

  const lone = addEntity(ER, { name: "Ordem de serviço" });
  assert.equal(lineAt(lone.text, 4), '  "Ordem de serviço"');
  assert.match(lone.explanation, /entre aspas porque tem espaço ou caractere especial/);
  assert.match(lone.explanation, /sem atributos/);
  assert.equal(addEntity(ER, { name: "cliente" }).ok, false, "a duplicate ignoring case");
  assert.match(addEntity(ER, { name: " " }).message, /Digite o nome/);
  assert.match(addEntity(ER, { name: "X", attributes: "int id\nsó" }).message, /Linha 2 dos atributos/);
  assert.match(addEntity(ER, { name: "X", attributes: "int id ZZ" }).text, /int id "ZZ"/, "a word that is not a key is part of the comment, quoted");
});

test("CP-08 add attribute: into the block of the entity, creating the block when the entity only has relationships", async () => {
  const { addAttribute } = await load("er.ts");
  const withBlock = 'erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  CLIENTE {\n    int id PK\n  }\n';
  const added = addAttribute(withBlock, { entity: "CLIENTE", type: "string", name: "nome", key: "" });
  assert.equal(added.text, 'erDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  CLIENTE {\n    int id PK\n    string nome\n  }\n');
  assert.deepEqual(added.changedLines, [5]);
  assert.match(added.explanation, /entra no bloco de CLIENTE: tipo string, nome nome/);

  const created = addAttribute(ER, { entity: "PEDIDO", type: "date", name: "criado em", key: "fk", comment: "Data do pedido" });
  assert.equal(created.text, `${ER}  PEDIDO {\n    date criado_em FK "Data do pedido"\n  }\n`);
  assert.deepEqual(created.changedLines, [4, 5, 6]);
  assert.match(created.explanation, /só aparecia nas relações/);
  assert.match(created.explanation, /não aceita acentos|ajustado/);

  assert.match(addAttribute(withBlock, { entity: "CLIENTE", type: "int", name: "id" }).message, /já tem um atributo chamado id/);
  assert.match(addAttribute(ER, { entity: "FANTASMA", type: "int", name: "id" }).message, /Escolha uma entidade/);
  assert.match(addAttribute(ER, { entity: "ITEM", type: "int", name: "id", key: "XX" }).message, /PK, FK ou UK/);
  assert.match(addAttribute(ER, { entity: "ITEM", type: "", name: "id" }).message, /tipo e de um nome/);
});

test("CP-09 relationships in plain language: every cardinality, strong and weak lines, an accented label with quotes", async () => {
  const { addRelationship, CARDINALITY } = await load("er.ts");
  const run = (extra) => addRelationship(ER, { from: "CLIENTE", to: "ITEM", perFrom: "zeroMany", perTo: "one", label: "compra", identifying: "yes", ...extra });
  const expected = { one: ["||", "||"], zeroOne: ["|o", "o|"], zeroMany: ["}o", "o{"], oneMany: ["}|", "|{"] };
  for (const [name, [left, right]] of Object.entries(expected)) {
    assert.equal(CARDINALITY[name].left, left);
    assert.equal(CARDINALITY[name].right, right);
    assert.match(lineAt(run({ perTo: name }).text, 4), new RegExp(`^  CLIENTE ${left.replace(/[|}]/g, "\\$&")}--o\\{ ITEM : "compra"$`), `left token of ${name}`);
    assert.match(lineAt(run({ perFrom: name }).text, 4), new RegExp(`^  CLIENTE \\|\\|--${right.replace(/[|{]/g, "\\$&")} ITEM : "compra"$`), `right token of ${name}`);
  }
  const weak = run({ identifying: "no" });
  assert.equal(lineAt(weak.text, 4), '  CLIENTE ||..o{ ITEM : "compra"');
  assert.match(weak.explanation, /linha pontilhada \(\.\.\)/);
  assert.match(run().explanation, /Cada CLIENTE se relaciona com zero ou mais ITEM, e cada ITEM com exatamente um CLIENTE/);
  assert.match(run().explanation, /linha cheia \(--\)/);
  const quoted = run({ label: 'faz "ação" rápida' });
  assert.equal(lineAt(quoted.text, 4), '  CLIENTE ||--o{ ITEM : "faz #quot;ação#quot; rápida"');
  assert.match(quoted.explanation, /entre aspas, assim aceita acentos e espaços/);
  assert.equal(lineAt(addRelationship("erDiagram\n  \"Ordem de serviço\" ||--o{ ITEM : tem\n", { from: "Ordem de serviço", to: "ITEM", perFrom: "one", perTo: "one", label: "x" }).text, 3), '  "Ordem de serviço" ||--|| ITEM : "x"');
  assert.equal(run({ from: "FANTASMA" }).ok, false);
  assert.match(run({ perFrom: "" }).message, /duas perguntas/);
  assert.match(run({ label: "  " }).message, /O que a relação significa|Digite o que/);
  assert.equal(addRelationship(ER, { from: "ITEM", to: "ITEM", perFrom: "zeroMany", perTo: "zeroOne", label: "contém" }).ok, true, "a recursive relationship is allowed");
});

test("CP-10 every action touches only what it says: the other lines stay, and changedLines point at the new text", async () => {
  const { actionsFor, initialValues } = await load("index.ts");
  const samples = {
    sequence: { text: SEQ, values: { "sequence.participant": { name: "Banco" }, "sequence.message": { label: "Pede" }, "sequence.note": { text: "Nota" }, "sequence.block": { label: "Sempre", count: "1" } } },
    er: { text: ER, values: { "er.entity": { name: "PRODUTO", attributes: "int id PK" }, "er.attribute": { name: "valor", type: "float" }, "er.relationship": { label: "tem" } } },
  };
  for (const [type, { text, values }] of Object.entries(samples)) {
    for (const spec of actionsFor(type)) {
      const result = spec.run(text, { ...initialValues(spec, text), ...values[spec.id] });
      assert.equal(result.ok, true, `${spec.id}: ${result.message}`);
      const before = text.split("\n");
      const after = result.text.split("\n");
      for (const n of result.changedLines) assert.ok(n >= 1 && n <= after.length && after[n - 1].trim() !== "", `${spec.id}: line ${n}`);
      const kept = after.filter((_, i) => !result.changedLines.includes(i + 1)).map((l) => l.trim());
      for (const line of before.filter((l) => l.trim())) assert.ok(kept.includes(line.trim()) || spec.id === "sequence.block", `${spec.id} kept: ${line}`);
      assert.ok(result.explanation.length > 20, `${spec.id} explains itself`);
    }
  }
});

test("CP-11 the catalog: sequence and ER have a panel, the other types stay text; forms are filled from the code; no emojis", async () => {
  const { actionsFor, elementChoices, initialValues, questionOf } = await load("index.ts");
  assert.deepEqual(actionsFor("sequence").map((a) => a.id), ["sequence.participant", "sequence.message", "sequence.note", "sequence.block"]);
  assert.deepEqual(actionsFor("er").map((a) => a.id), ["er.entity", "er.attribute", "er.relationship"]);
  for (const type of ["flowchart-v2", "classDiagram", "stateDiagram", "gantt"]) assert.deepEqual(actionsFor(type), [], type);
  assert.deepEqual(elementChoices("participants", "sequenceDiagram\n  actor U as Usuário\n  U->>API: x\n"), [{ value: "U", label: "Usuário (U)" }, { value: "API", label: "API" }]);
  assert.deepEqual(elementChoices("entities", ER).map((c) => c.value), ["CLIENTE", "PEDIDO", "ITEM"]);
  const message = actionsFor("sequence").find((a) => a.id === "sequence.message");
  assert.deepEqual([initialValues(message, SEQ).from, initialValues(message, SEQ).to], ["Cliente", "Loja"], "sender and receiver start different");
  const note = actionsFor("sequence").find((a) => a.id === "sequence.note");
  assert.deepEqual([initialValues(note, SEQ).a, initialValues(note, SEQ).b], ["Cliente", ""], "an optional element starts empty");
  assert.equal(initialValues(message, "sequenceDiagram\n").from, "", "no participants yet: nothing to pick");
  const rel = actionsFor("er").find((a) => a.id === "er.relationship");
  const values = { from: "CLIENTE", to: "PEDIDO" };
  assert.equal(questionOf(rel.fields.find((f) => f.name === "perFrom"), values), "Quantos PEDIDO cada CLIENTE pode ter?");
  assert.equal(questionOf(rel.fields.find((f) => f.name === "perTo"), values), "Quantos CLIENTE cada PEDIDO pode ter?");
  assert.equal(questionOf(rel.fields.find((f) => f.name === "label"), values), "O que a relação significa");
  for (const spec of [...actionsFor("sequence"), ...actionsFor("er")]) {
    assert.match(spec.icon, /^fa-(solid|regular) fa-/, spec.id);
    assert.equal(/\p{Extended_Pictographic}/u.test(JSON.stringify({ ...spec, run: undefined })), false, `${spec.id} has no emojis`);
  }
});

test("CP-12 editing by hand between actions is safe: the actions always read the current text", async () => {
  const { addMessage } = await load("sequence.ts");
  const { sequenceParticipants } = await load("sequence.ts");
  const first = addMessage(SEQ, { from: "Cliente", to: "Loja", label: "um", arrow: "call" });
  const edited = first.text.replaceAll("Loja", "Mercado");
  assert.deepEqual(sequenceParticipants(edited).map((p) => p.id), ["Cliente", "Mercado"], "a name changed by hand is what the form offers");
  assert.equal(addMessage(edited, { from: "Cliente", to: "Loja", label: "dois" }).ok, false, "the old name is gone");
  assert.equal(addMessage(edited, { from: "Cliente", to: "Mercado", label: "dois" }).ok, true);
});