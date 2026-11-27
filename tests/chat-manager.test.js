// Chat manager: moving a chat between projects (file, tombstone, database) and the destination suggestion.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { createTestDatabase } = require("../ui/server/db/connection");
const { createChatRepo } = require("../ui/server/db/repos/chat.repo");
const { moveChat, MoveError } = require("../tools/lib/chat-manager/move");
const { listChats, shortIdOf } = require("../tools/lib/chat-manager/inventory");
const { createSuggester } = require("../tools/lib/chat-manager/suggest");
const { writeChat } = require("../tools/lib/chat-store");
const { isMoved, markMoved } = require("../tools/lib/chat-manager/moved");
const { run } = require("../tools/chats");

const SESSION = "aaaa1111-0000-0000-0000-000000000000";
const chatText = (title, body, session = SESSION) =>
  `---\ntitulo: ${JSON.stringify(title)}\nsessao: ${session}\norigem: "x"\ninicio: 2026-11-20T10:00:00.000Z\nfim: 2026-11-20T11:00:00.000Z\nagente: "claude"\n---\n\n# ${title}\n\n## Você\n\n${body}\n`;

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chat-manager-"));
  for (const slug of ["alfa", "beta"]) fs.mkdirSync(path.join(dir, slug, "chats"), { recursive: true });
  return { dir, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const sync = (dir, slug, file) =>
  writeChat({ chatsDir: path.join(dir, slug, "chats"), name: file, sessionId: SESSION, shortId: "aaaa1111", text: chatText("Assunto", "texto") });

test("moving a chat moves the file, leaves a tombstone and keeps the importers from recreating it", () => {
  const { dir, done } = fixture();
  try {
    const file = "2026-11-20-assunto-aaaa1111.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), chatText("Assunto", "texto"));
    const r = moveChat({ projectsDir: dir, from: "alfa", to: "beta", file });
    assert.equal(r.newFile, file);
    assert.ok(fs.existsSync(path.join(dir, "beta", "chats", file)));
    assert.ok(!fs.existsSync(path.join(dir, "alfa", "chats", file)));
    // The next sync of the same source session targets alfa again: unchanged, and nothing is recreated there.
    assert.equal(sync(dir, "alfa", file).state, "sem mudança");
    assert.ok(!fs.existsSync(path.join(dir, "alfa", "chats", file)));
    assert.equal(isMoved(path.join(dir, "alfa", "chats"), "aaaa1111"), true);
    // Moving it back clears the tombstone, so alfa accepts the chat again.
    moveChat({ projectsDir: dir, from: "beta", to: "alfa", file });
    assert.ok(fs.existsSync(path.join(dir, "alfa", "chats", file)));
    assert.equal(isMoved(path.join(dir, "alfa", "chats"), "aaaa1111"), false);
    assert.equal(isMoved(path.join(dir, "beta", "chats"), "aaaa1111"), true); // it left beta, so beta must not re-import it
  } finally {
    done();
  }
});

test("a name clash in the destination gets a numeric suffix and nothing is overwritten", () => {
  const { dir, done } = fixture();
  try {
    const file = "2026-11-20-x-bbbb2222.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), chatText("A", "um"));
    fs.writeFileSync(path.join(dir, "beta", "chats", file), chatText("B", "dois", "bbbb2222-1"));
    const r = moveChat({ projectsDir: dir, from: "alfa", to: "beta", file });
    assert.equal(r.newFile, "2026-11-20-x-bbbb2222-2.md");
    assert.match(fs.readFileSync(path.join(dir, "beta", "chats", file), "utf8"), /dois/);
  } finally {
    done();
  }
});

test("invalid moves are refused", () => {
  const { dir, done } = fixture();
  try {
    const base = { projectsDir: dir, from: "alfa", to: "beta", file: "a.md" };
    for (const patch of [{ to: "alfa" }, { to: "../x" }, { file: "../a.md" }, { file: "ausente.md" }, { to: "inexistente" }]) {
      assert.throws(() => moveChat({ ...base, ...patch }), MoveError, JSON.stringify(patch));
    }
  } finally {
    done();
  }
});

test("the database conversation follows the file, messages and sessions included", () => {
  const { dir, done } = fixture();
  const db = createTestDatabase();
  try {
    const repo = createChatRepo(db);
    const file = "2026-11-20-assunto-aaaa1111.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), chatText("Assunto", "texto"));
    const c = repo.createConversation({ projectId: "alfa", sourceFile: file });
    repo.appendMessages(c.id, [{ role: "user", content: "oi" }]);
    repo.setEngineSession(c.id, "claude", "sess-1");
    const r = moveChat({ projectsDir: dir, from: "alfa", to: "beta", file, repo });
    assert.equal(r.conversation, true);
    assert.equal(repo.getConversation(c.id).projectId, "beta");
    assert.equal(repo.findByFile("beta", file)?.id, c.id);
    assert.equal(repo.findByFile("alfa", file), null);
    assert.equal(repo.countMessages(c.id), 1);
    assert.equal(repo.getEngineSessions(c.id)[0].engineSessionId, "sess-1");
  } finally {
    db.close();
    done();
  }
});

test("a database clash aborts the move before the file is touched", () => {
  const { dir, done } = fixture();
  const db = createTestDatabase();
  try {
    const repo = createChatRepo(db);
    const file = "2026-11-20-assunto-aaaa1111.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), chatText("Assunto", "texto"));
    repo.createConversation({ projectId: "alfa", sourceFile: file });
    // The name is free on disk in beta but already linked to a conversation there: the move must fail untouched.
    repo.createConversation({ projectId: "beta", sourceFile: file });
    assert.throws(() => moveChat({ projectsDir: dir, from: "alfa", to: "beta", file, repo }), /já tem uma conversa/);
    assert.ok(fs.existsSync(path.join(dir, "alfa", "chats", file)));
    assert.ok(!fs.existsSync(path.join(dir, "beta", "chats", file)));
  } finally {
    db.close();
    done();
  }
});

test("shortIdOf prefers the session header and falls back to the file name", () => {
  assert.equal(shortIdOf("2026-11-20-projetos-aaaa1111.md", "---\nsessao: abcd1234-ef\n---\n"), "abcd1234");
  assert.equal(shortIdOf("2026-11-20-projetos-aaaa1111.md"), "aaaa1111");
  assert.equal(shortIdOf("2026-11-20-projetos-aaaa1111-claude-2.md"), "aaaa1111");
});

test("suggestion points a chat to the project whose vocabulary it shares, and leaves thin chats alone", () => {
  const { dir, done } = fixture();
  try {
    fs.writeFileSync(path.join(dir, "alfa", "instructions.md"), "dispensacao medicamentos farmacia prescricao paciente estoque");
    fs.writeFileSync(path.join(dir, "beta", "instructions.md"), "restaurante cardapio comanda garcom mesa cozinha pedidos");
    const file = "2026-11-20-cardapio-cccc3333.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file),
      chatText("Cardapio do restaurante", "preciso ajustar o cardapio do restaurante, a comanda do garcom e os pedidos da cozinha para cada mesa"));
    const thin = "2026-11-20-ola-dddd4444.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", thin), chatText("ola", "ola", "dddd4444-1"));
    const s = createSuggester(dir);
    assert.equal(s.suggest("alfa", file, "Cardapio do restaurante").suggested, "beta");
    assert.equal(s.suggest("alfa", thin, "ola").suggested, null);
    assert.equal(listChats(dir, "alfa").length, 2);
  } finally {
    done();
  }
});

test("CLI move with --dry-run changes nothing and prints the plan", () => {
  const { dir, done } = fixture();
  try {
    const file = "2026-11-20-assunto-aaaa1111.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), chatText("Assunto", "texto"));
    const lines = [];
    run(["move", "--from", "alfa", "--to", "beta", "--file", file, "--dry-run"], { log: (l) => lines.push(l) }, { projectsDir: dir, repo: null });
    assert.match(lines[0], /\[dry-run\] alfa\/chats\/.* -> beta\/chats\//);
    assert.ok(fs.existsSync(path.join(dir, "alfa", "chats", file)));
  } finally {
    done();
  }
});

const withTurn = (turn, session = SESSION) => chatText("Assunto", turn, session);
const syncTurn = (dir, file, turn) =>
  writeChat({ chatsDir: path.join(dir, "alfa", "chats"), name: file, sessionId: SESSION, shortId: "aaaa1111", text: withTurn(turn) });

test("CP-01: a new turn of a moved chat is written in the destination, not recreated in the source", () => {
  const { dir, done } = fixture();
  try {
    const file = "2026-11-20-assunto-aaaa1111.md";
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), withTurn("turno 1"));
    moveChat({ projectsDir: dir, from: "alfa", to: "beta", file });
    assert.equal(syncTurn(dir, file, "turno 2").state, "atualizada");
    assert.match(fs.readFileSync(path.join(dir, "beta", "chats", file), "utf8"), /turno 2/);
    assert.ok(!fs.existsSync(path.join(dir, "alfa", "chats", file)));
  } finally {
    done();
  }
});

test("CP-02: chained moves and a suffixed name keep one updated file and leave other sessions alone", () => {
  const { dir, done } = fixture();
  try {
    fs.mkdirSync(path.join(dir, "gama", "chats"), { recursive: true });
    const file = "2026-11-20-assunto-aaaa1111.md";
    const other = withTurn("outra sessao", "ffff9999-1");
    fs.writeFileSync(path.join(dir, "alfa", "chats", file), withTurn("turno 1"));
    fs.writeFileSync(path.join(dir, "beta", "chats", file), other);
    const first = moveChat({ projectsDir: dir, from: "alfa", to: "beta", file });
    assert.equal(first.newFile, "2026-11-20-assunto-aaaa1111-2.md");
    moveChat({ projectsDir: dir, from: "beta", to: "gama", file: first.newFile });
    syncTurn(dir, file, "turno 2");
    const inGama = fs.readdirSync(path.join(dir, "gama", "chats")).filter((f) => f.endsWith(".md"));
    assert.equal(inGama.length, 1);
    assert.match(fs.readFileSync(path.join(dir, "gama", "chats", inGama[0]), "utf8"), /turno 2/);
    assert.equal(fs.readFileSync(path.join(dir, "beta", "chats", file), "utf8"), other);
    assert.deepEqual(fs.readdirSync(path.join(dir, "alfa", "chats")).filter((f) => f.endsWith(".md")), []);
  } finally {
    done();
  }
});

test("CP-03: a tombstone pointing to a missing project writes nothing", () => {
  const { dir, done } = fixture();
  try {
    const file = "2026-11-20-assunto-aaaa1111.md";
    markMoved(path.join(dir, "alfa", "chats"), "aaaa1111", "sumiu");
    assert.equal(syncTurn(dir, file, "turno 2").state, "sem mudança");
    assert.ok(!fs.existsSync(path.join(dir, "sumiu")));
    assert.ok(!fs.existsSync(path.join(dir, "alfa", "chats", file)));
  } finally {
    done();
  }
});
