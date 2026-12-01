// @ts-check
// EP-22.02: GET /api/projects (light list with classification) and POST /api/project/:slug/meta, over a real server.
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness-project-meta-http-"));
const PROJECTS = path.join(ROOT, "projects");
process.env.HARNESS_ROOT = ROOT;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
process.env.HARNESS_DB_PATH = path.join(ROOT, "data", "harness.sqlite");
fs.mkdirSync(path.join(ROOT, "global"), { recursive: true });
fs.copyFileSync(path.join(__dirname, "..", "global", "project-taxonomy.json"), path.join(ROOT, "global", "project-taxonomy.json"));

const state = require("../tools/lib/state");
const { createServer } = require("../ui/server");
const { apiProjectMetaSave } = require("../ui/server/controllers/project-meta.controller");

const metaFile = (slug) => path.join(PROJECTS, slug, "project-meta.json");
function addProject(slug, { chats = 0, meta } = {}) {
  fs.mkdirSync(path.join(PROJECTS, slug, "chats"), { recursive: true });
  for (let i = 0; i < chats; i += 1) {
    fs.writeFileSync(path.join(PROJECTS, slug, "chats", `2026-11-0${i + 1}-conversa.md`), `---\nfim: 2026-11-0${i + 1}T10:00:00Z\n---\n# conversa ${i}\n`);
  }
  if (meta !== undefined) fs.writeFileSync(metaFile(slug), typeof meta === "string" ? meta : JSON.stringify(meta));
}
addProject("alfa", { chats: 2, meta: { schema: 1, category: "pessoal", tags: ["gtd"], pinned: true, archived: false, updatedAt: "2026-11-01T00:00:00.000Z" } });
addProject("beta");
addProject("gama", { meta: { schema: 1, category: "negocios", tags: [], pinned: false, archived: true, updatedAt: null } });

let server;
let base = "";
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => {
  server.closeAllConnections();
  server.close();
  require("../ui/server/db/connection").closeDb();
  fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

const get = async (url) => {
  const res = await fetch(`${base}${url}`);
  return { status: res.status, body: await res.json().catch(() => null) };
};
const post = async (slug, body) => {
  const res = await fetch(`${base}/api/project/${slug}/meta`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const find = (list, slug) => list.projects.find((p) => p.slug === slug);

test("CP-01: GET /api/projects lists every project with defaults, taxonomy and counts", async () => {
  const { status, body } = await get("/api/projects");
  assert.equal(status, 200);
  assert.deepEqual(body.projects.map((p) => p.slug), ["alfa", "beta", "gama"], "one record per project, ordered by slug");
  assert.deepEqual(find(body, "beta"), {
    slug: "beta", category: null, tags: [], pinned: false, archived: false, chatCount: 0, lastChatAt: null, pendingReviews: 0, invalid: false,
  });
  const alfa = find(body, "alfa");
  assert.deepEqual([alfa.category, alfa.tags, alfa.pinned, alfa.chatCount], ["pessoal", ["gtd"], true, 2]);
  assert.equal(typeof alfa.pendingReviews, "number");
  assert.equal(alfa.lastChatAt, "2026-11-02T10:00:00Z", "the newest conversation, with date and time as in the contract");
  assert.deepEqual(body.taxonomy.map((c) => c.id), ["trabalho", "negocios", "pessoal", "plataforma-ia"]);
  assert.equal(body.invalidCount, 0);
});

test("CP-02: the list includes archived projects and leaves the filtering to the client", async () => {
  const { body } = await get("/api/projects");
  assert.equal(find(body, "gama").archived, true);
});

test("CP-03: an invalid project-meta.json does not break the list and raises invalidCount", async () => {
  addProject("delta", { meta: "{ not json" });
  addProject("epsilon", { meta: JSON.stringify({ schema: 1, category: "inexistente", tags: [] }) });
  const { status, body } = await get("/api/projects");
  assert.equal(status, 200);
  assert.deepEqual([find(body, "delta").invalid, find(body, "delta").category], [true, null]);
  assert.equal(find(body, "epsilon").invalid, true);
  assert.equal(body.invalidCount, 2);
  assert.equal(find(body, "alfa").invalid, false);
  fs.rmSync(path.join(PROJECTS, "delta"), { recursive: true, force: true });
  fs.rmSync(path.join(PROJECTS, "epsilon"), { recursive: true, force: true });
});

test("CP-04: POST saves by merge, returns the record and the next GET reflects it", async () => {
  const saved = await post("beta", { category: "trabalho", tags: ["  Saude ", "SAUDE", "x"] });
  assert.equal(saved.status, 200);
  assert.deepEqual([saved.body.category, saved.body.tags], ["trabalho", ["saude", "x"]]);
  assert.ok(saved.body.updatedAt, "updatedAt is set by the server");
  const merged = await post("beta", { pinned: true });
  assert.deepEqual([merged.body.category, merged.body.pinned], ["trabalho", true], "fields not sent are kept");
  const { body } = await get("/api/projects");
  assert.deepEqual([find(body, "beta").category, find(body, "beta").pinned, find(body, "beta").tags], ["trabalho", true, ["saude", "x"]]);
  assert.equal(JSON.parse(fs.readFileSync(metaFile("beta"), "utf8")).schema, 1);
});

function mockReq(remote) {
  return {
    url: "/api/project/alfa/meta", method: "POST",
    headers: { host: remote, "content-type": "application/json", origin: `http://${remote}` },
    socket: { remoteAddress: remote },
    on(event, cb) { if (event === "data") setTimeout(() => cb('{"pinned":false}'), 1); if (event === "end") setTimeout(() => cb(), 5); return this; },
  };
}
const mockRes = () => ({ statusCode: 200, headers: {}, body: null, setHeader(k, v) { this.headers[k] = v; }, writeHead(code) { this.statusCode = code; }, end(data) { this.body = data; } });

test("CP-05: a write from outside the loopback is refused with 403 and changes nothing", async () => {
  const before = fs.readFileSync(metaFile("alfa"), "utf8");
  const res = mockRes();
  await apiProjectMetaSave({ req: mockReq("192.168.1.50"), res, params: ["alfa"] });
  assert.equal(res.statusCode, 403);
  assert.equal(fs.readFileSync(metaFile("alfa"), "utf8"), before);
  const local = mockRes();
  await apiProjectMetaSave({ req: mockReq("127.0.0.1"), res: local, params: ["alfa"] });
  assert.equal(local.statusCode, 200, "the same call from the loopback works");
  fs.writeFileSync(metaFile("alfa"), before);
});

test("CP-06: unknown slug is 404 and an invalid body is 400 with code and field", async () => {
  const unknown = await post("nao-existe", { pinned: true });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.code, "INVALID_PROJECT");
  assert.equal(fs.existsSync(path.join(PROJECTS, "nao-existe")), false, "nothing was created");
  const cases = [
    [{ tags: ["x".repeat(30)] }, "INVALID_TAG", "tags[0]"],
    [{ tags: Array.from({ length: 9 }, (_, i) => `t${i}`) }, "TOO_MANY_TAGS", "tags"],
    [{ category: "inexistente" }, "INVALID_CATEGORY", "category"],
    [{ updatedAt: "2000-01-01T00:00:00.000Z" }, "INVALID_FIELD", "updatedAt"],
    [{ pinned: "sim" }, "INVALID_FIELD", "pinned"],
  ];
  for (const [body, code, field] of cases) {
    const got = await post("alfa", body);
    assert.equal(got.status, 400, JSON.stringify(body));
    assert.deepEqual([got.body.code, got.body.field], [code, field]);
    assert.equal(typeof got.body.error, "string");
  }
  assert.equal((await post("alfa", "{ not json")).status, 400);
  const notObject = await post("alfa", "[1]");
  assert.deepEqual([notObject.status, notObject.body.code], [400, "INVALID_FIELD"]);
});

test("CP-07: repeated requests do not scan the projects again", async (t) => {
  await get("/api/projects");
  const scan = t.mock.method(state, "scan");
  await get("/api/projects");
  await post("alfa", { tags: ["gtd", "novo"] });
  await get("/api/projects");
  assert.equal(scan.mock.callCount(), 0, "stats come from the existing overview cache");
  addProject("zeta", { chats: 1 });
  await get("/api/projects");
  await get("/api/projects");
  assert.equal(scan.mock.callCount(), 1, "only the new project is scanned, once");
  fs.rmSync(path.join(PROJECTS, "zeta"), { recursive: true, force: true });
});

test("CP-08: the existing routes keep answering", async () => {
  assert.equal((await get("/api/overview")).status, 200);
  assert.equal((await get("/api/project/alfa")).status, 200);
  assert.equal((await get("/api/engines")).status, 200);
});

test("CP-09: 25 and 100 projects list quickly once the cache is warm", async (t) => {
  const timed = async () => { const at = performance.now(); const got = await get("/api/projects"); return { got, ms: Math.round(performance.now() - at) }; };
  const add = (from, to) => { for (let i = from; i < to; i += 1) addProject(`bulk-${String(i).padStart(3, "0")}`, { chats: i % 3, meta: { schema: 1, category: "pessoal", tags: [`t${i % 5}`], pinned: false, archived: false, updatedAt: null } }); };
  for (const [from, to] of [[0, 22], [22, 100]]) {
    add(from, to);
    const cold = await timed();
    // Best of three warm calls: the limit measures the endpoint, not a CPU spike from the parallel suite.
    const runs = [await timed(), await timed(), await timed()];
    const warm = runs.reduce((best, run) => (run.ms < best.ms ? run : best));
    const total = warm.got.body.projects.length;
    t.diagnostic(`GET /api/projects with ${total} projects: cold ${cold.ms} ms, warm ${warm.ms} ms`);
    assert.equal(total, to + 3);
    assert.equal(cold.got.body.projects.length, total);
    assert.ok(warm.ms < 1000, `warm list took ${warm.ms} ms`);
  }
});
