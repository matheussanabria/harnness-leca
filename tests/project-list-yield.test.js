// GET /api/projects with a cold cache scans every project: the server must keep answering between projects.
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "harness-project-list-yield-"));
const PROJECTS = path.join(ROOT, "projects");
process.env.HARNESS_ROOT = ROOT;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
for (const slug of ["alfa", "beta", "gama"]) fs.mkdirSync(path.join(PROJECTS, slug, "chats"), { recursive: true });

const { apiProjectsList } = require("../ui/server/controllers/project-meta.controller");

test.after(() => fs.rmSync(ROOT, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));

test("CP-01: other work runs between projects while the list is built", async () => {
  let turns = 0;
  let running = true;
  const tick = () => { if (running) { turns += 1; setImmediate(tick); } };
  setImmediate(tick);
  let seen = -1;
  let body = "";
  await apiProjectsList({ res: { setHeader() {}, writeHead() {}, end(data) { seen = turns; body = data; } } });
  running = false;
  assert.ok(seen >= 3, `the event loop turned ${seen} times for 3 projects`);
  assert.deepEqual(JSON.parse(body).projects.map((p) => p.slug), ["alfa", "beta", "gama"]);
});
