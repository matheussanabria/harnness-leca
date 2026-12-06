// EP-33.05: the Memory tab API (list agents, propose, decide) and the page address.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-agent-http-"));
process.env.HARNESS_ROOT = TMP;
process.env.HARNESS_ENGINE_HOST = "0";
process.env.DAI_PATH = path.join(TMP, "dai");
const put = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const agentDir = path.join(TMP, "dai", ".agents", "frontend-engineer");
put(path.join(agentDir, "AGENT.md"), "# Frontend Engineer\n\nBuilds screens.\n");
put(path.join(agentDir, "manifest.yaml"), 'agent:\n  contract: 2\n  name: "Frontend Engineer"\n  description: >\n    Builds screens\n    with every state.\n  how:\n    skills:\n      - react19-expert\n    tools:\n      - read\n');
fs.mkdirSync(path.join(TMP, "projects", "demo"), { recursive: true });
fs.mkdirSync(path.join(TMP, "global"), { recursive: true });
fs.writeFileSync(path.join(TMP, "projects", ".active"), "demo\n");

const { createServer } = require("../ui/server");
let server, base;
test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  server.closeAllConnections();
  server.close();
  require("../ui/server/db/connection").closeDb();
  await new Promise((resolve) => setTimeout(resolve, 250));
  removeDir(TMP);
});

const API = "/api/project/demo/agents";
const get = async (p) => (await fetch(base + p)).json();
const post = (p, body, origin = base) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(body) });

test("EP-33: the agent is listed once with name and skills from the DAI manifest", async () => {
  const { agents } = await get(API);
  const found = agents.filter((a) => a.id === "frontend-engineer");
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Frontend Engineer");
  assert.deepEqual(found[0].skills, ["react19-expert"]);
  assert.equal(found[0].description, "Builds screens with every state.");
});

test("EP-33: propose, approve and reject through the API; a decided lesson is refused", async () => {
  const mem = `${API}/frontend-engineer/memory`;
  const lessonsPath = `${API}/frontend-engineer/lessons`;
  const propose = async (name) => (await post(lessonsPath, { name, description: `Licao ${name}` })).json();
  const first = await propose("one");
  const second = await propose("two");
  assert.equal((await post(`${lessonsPath}/${first.id}`, { decision: "approve", description: "Texto revisado" })).status, 200);
  assert.equal((await post(`${lessonsPath}/${second.id}`, { decision: "reject" })).status, 200);
  assert.equal((await post(`${lessonsPath}/${first.id}`, { decision: "reject" })).status, 400);
  const data = await get(mem);
  assert.deepEqual(data.craft.map((i) => i.description), ["Texto revisado"]);
  assert.deepEqual(data.lessons.map((l) => l.status).sort(), ["approved", "rejected"]);
});

test("EP-33: bad requests are refused and a foreign origin cannot decide", async () => {
  const lessonsPath = `${API}/frontend-engineer/lessons`;
  assert.equal((await post(lessonsPath, { name: "x", description: "y" }, "http://evil.example")).status, 403);
  assert.equal((await post(lessonsPath, { name: "../x", description: "y" })).status, 400);
  assert.equal((await post(`${lessonsPath}/000000000000`, { decision: "all" })).status, 400);
  assert.equal((await fetch(`${base}/api/project/nope/agents`)).status, 404);
  assert.equal((await fetch(`${base}${API}/ghost/memory`)).status, 400);
});

test("EP-33: /agentes serves the page", async () => {
  const res = await fetch(`${base}/agentes`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /agentes-page\.js/);
});

test("EP-33.19: search, essential mark and reindex through the API", async () => {
  const mem = `${API}/frontend-engineer/memory`;
  const mark = (body, origin) => post(`${mem}/essential`, { layer: "craft", name: "one", essential: true, ...body }, origin);
  assert.equal((await mark({}, "http://evil.example")).status, 403);
  assert.equal((await mark({ essential: "yes" })).status, 400);
  assert.equal((await mark({ layer: "global" })).status, 400);
  assert.equal((await mark({})).status, 200);
  const found = await get(`${mem}/search?q=revisado`);
  assert.deepEqual(found.items.map((i) => [i.name, i.essential, i.file]), [["one", true, undefined]]);
  assert.deepEqual(found.essential, { used: 1, cap: 10 });
  assert.equal((await (await post(`${mem}/reindex`, {})).json()).available, true);
});
