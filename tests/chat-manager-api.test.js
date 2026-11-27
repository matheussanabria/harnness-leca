// Chat manager API over a real server and a temp root: list, move (file + database), refusals, static page.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness-chatmgr-"));
process.env.HARNESS_ROOT = TMP_ROOT;
process.env.HARNESS_DB_PATH = path.join(TMP_ROOT, "data", "harness.sqlite");
delete process.env.HARNESS_CHAT_STORE;
for (const slug of ["demo", "outro"]) fs.mkdirSync(path.join(TMP_ROOT, "projects", slug, "chats"), { recursive: true });
fs.mkdirSync(path.join(TMP_ROOT, "global"), { recursive: true });

const { createServer } = require("../ui/server");
const svc = require("../ui/server/services/chat/conversation.service");
let server, base;
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.closeAllConnections();
  server.close();
  svc.setStore(undefined);
  require("../ui/server/db/connection").closeDb();
  fs.rmSync(TMP_ROOT, { recursive: true, force: true });
});

const call = async (method, url, body) => {
  const res = await fetch(base + url, { method, headers: { "Content-Type": "application/json", Origin: base }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => null) };
};

test("lists projects with counts, filters chats by title and moves a chat with its database row", async () => {
  const saved = await call("POST", "/api/chat/save", { slug: "demo", engine: "claude", title: "Cardapio do bar", turns: [{ role: "user", text: "oi" }, { role: "assistant", engine: "claude", text: "ola" }], sessionId: "ses_aaaa1111" });
  assert.equal(saved.status, 200);
  const file = saved.body.fileName;

  const projects = await call("GET", "/api/chat-manager/projects");
  assert.deepEqual(projects.body.projects.find((p) => p.slug === "demo"), { slug: "demo", count: 1 });

  const hit = await call("GET", "/api/chat-manager/chats?project=demo&q=cardapio");
  assert.equal(hit.body.total, 1);
  assert.equal((await call("GET", "/api/chat-manager/chats?project=demo&q=zzz")).body.total, 0);
  assert.equal((await call("GET", "/api/chat-manager/chats?project=nao-existe")).status, 404);

  const moved = await call("POST", "/api/chat-manager/move", { from: "demo", to: "outro", files: [file] });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.moved, 1);
  assert.equal(moved.body.results[0].conversation, true);
  assert.ok(fs.existsSync(path.join(TMP_ROOT, "projects", "outro", "chats", file)));

  // The engine session now resolves under the new project, with the messages intact.
  const byFile = await call("GET", `/api/chat/conversations?project=outro&file=${encodeURIComponent(file)}`);
  assert.equal(byFile.status, 200);
  assert.equal(byFile.body.messageCount, 2);
  assert.deepEqual(byFile.body.sessions, { claude: "ses_aaaa1111" });
  assert.equal((await call("GET", `/api/chat/conversations?project=demo&file=${encodeURIComponent(file)}`)).status, 404);
});

test("move refuses unknown projects, empty lists and missing files without failing the batch", async () => {
  assert.equal((await call("POST", "/api/chat-manager/move", { from: "demo", to: "x", files: ["a.md"] })).status, 404);
  assert.equal((await call("POST", "/api/chat-manager/move", { from: "demo", to: "outro", files: [] })).status, 400);
  const r = await call("POST", "/api/chat-manager/move", { from: "demo", to: "outro", files: ["ausente.md"] });
  assert.equal(r.status, 200);
  assert.equal(r.body.moved, 0);
  assert.match(r.body.results[0].error, /não existe/);
});

test("the /conversas page is served", async () => {
  const res = await fetch(base + "/conversas");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /id="cvProject"/);
});
