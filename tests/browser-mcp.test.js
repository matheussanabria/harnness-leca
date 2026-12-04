// EP-31.05: the harness-browser MCP server over stdio: tool list, engine configs, host down, invalid steps.
const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const { startTestHost, startMcpClient } = require("./helpers/browser-mcp-harness");
const { engineConfig } = require("../tools/lib/browser-mcp/engine-config");

const MCP = path.join(__dirname, "..", "tools", "browser-mcp.js");
const fakePool = { newContext: async () => ({ context: {}, release: async () => {} }), close: async () => {} };

test("CP-01: initialize and tools/list expose the 9 browser tools", async () => {
  const c = startMcpClient({ HARNESS_ENGINE_HOST_URL: "http://127.0.0.1:9", HARNESS_ENGINE_HOST_TOKEN_FILE: "nope" });
  try {
    const init = await c.request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
    assert.equal(init.result.serverInfo.name, "harness-browser");
    assert.equal(init.result.protocolVersion, "2025-06-18");
    const list = await c.request("tools/list");
    assert.deepEqual(list.result.tools.map((t) => t.name).sort(), ["browser_cancel", "browser_events", "browser_evidence", "browser_finish", "browser_list", "browser_snapshot", "browser_start", "browser_status", "browser_step"]);
    for (const t of list.result.tools) assert.equal(t.inputSchema.type, "object");
    assert.equal((await c.request("tools/call", { name: "nope", arguments: {} })).error.code, -32602);
    assert.equal((await c.request("unknown/method")).error.code, -32601);
  } finally {
    c.close();
  }
});

test("CP-08: the printed config points every engine at the same server", () => {
  for (const engine of ["claude", "codex", "gemini", "opencode"]) {
    const out = execFileSync(process.execPath, [MCP, "--config", engine], { encoding: "utf8" });
    assert.match(out, /browser-mcp\.js/);
    assert.match(out, new RegExp(`HARNESS_BROWSER_ENGINE[" =:]+"?${engine}`));
    assert.ok(engineConfig(engine).where.length > 0);
  }
  assert.equal(JSON.parse(engineConfig("claude").text).mcpServers["harness-browser"].command, "node");
  assert.equal(JSON.parse(engineConfig("opencode").text).mcp["harness-browser"].type, "local");
  assert.match(engineConfig("codex").text, /^\[mcp_servers\.harness-browser\]/);
  assert.equal(engineConfig("cursor"), null);
  assert.throws(() => execFileSync(process.execPath, [MCP, "--config", "cursor"], { stdio: "pipe" }), (e) => e.status === 2);
});

test("CP-09: with the host down a tool answers host_unavailable as a tool error", async () => {
  const c = startMcpClient({ HARNESS_ENGINE_HOST_URL: "http://127.0.0.1:9", HARNESS_ENGINE_HOST_TOKEN_FILE: path.join(__dirname, "fixtures", "browser", "form.html") });
  const none = startMcpClient({ HARNESS_ENGINE_HOST_URL: "http://127.0.0.1:9", HARNESS_ENGINE_HOST_TOKEN_FILE: path.join(__dirname, "no-such-token") });
  try {
    const r = await c.tool("browser_list", {});
    assert.equal(r.isError, true);
    assert.equal(r.json.code, "host_unavailable");
    assert.equal((await none.tool("browser_status", { id: "bj-0000000000000000" })).json.code, "host_unavailable");
  } finally {
    c.close();
    none.close();
  }
});

test("interactive sessions are capped so one agent cannot exhaust the host", async () => {
  const { createTestDatabase } = require("../ui/server/db/connection");
  const { createBrowserJobsRepo } = require("../ui/server/db/repos/browser-jobs.repo");
  const { createInteractiveSessions } = require("../ui/server/services/browser/browser-interactive.service");
  const { validateBrowserJob } = require("../ui/server/services/browser/browser-job-schema");
  const db = createTestDatabase();
  const repo = createBrowserJobsRepo(db);
  const sessions = createInteractiveSessions({ repo, pool: fakePool, jobsDir: "x", maxSessions: 1, open: async () => ({ run: async () => ({}), url: () => "http://127.0.0.1:9/" }) });
  try {
    for (const id of ["bj-a", "bj-b"]) {
      repo.insert({ id, job: validateBrowserJob({ schema: "browser-job@1", title: "t", requestedBy: { kind: "agent", id: "x", engine: "codex" }, mode: "interactive", startUrl: "http://127.0.0.1:9/", allowDomains: ["127.0.0.1"] }).job });
    }
    assert.equal((await sessions.step("bj-a", { op: "snapshot" })).ok, true);
    assert.equal((await sessions.step("bj-b", { op: "snapshot" })).code, "capacity");
    assert.equal(repo.get("bj-b").status, "queued");
    await sessions.finish("bj-a");
    assert.equal((await sessions.step("bj-b", { op: "snapshot" })).ok, true);
  } finally {
    await sessions.closeAll();
    db.close();
  }
});

test("CP-07: an invalid step is refused with its errors before anything runs; the requester is the agent", async () => {
  const h = await startTestHost({ pool: fakePool });
  const c = startMcpClient(h.env);
  try {
    const started = await c.tool("browser_start", { title: "t", startUrl: "http://127.0.0.1:9/", allowDomains: ["127.0.0.1"] });
    assert.equal(started.isError, false, JSON.stringify(started.json));
    const id = started.json.id;
    assert.deepEqual(h.repo.get(id).requester, { kind: "agent", id: "tester", engine: "claude" });
    assert.equal(h.repo.get(id).mode, "interactive");
    const bad = await c.tool("browser_step", { id, step: { op: "eval", script: "x" } });
    assert.equal(bad.isError, true);
    assert.equal(bad.json.code, "invalid_step");
    assert.equal(bad.json.errors[0].code, "invalid_op");
    const out = await c.tool("browser_step", { id, step: { op: "goto", url: "https://evil.test/" } });
    assert.equal(out.json.code, "invalid_step");
    assert.equal(h.repo.get(id).status, "queued", "nothing ran");
    const badStart = await c.tool("browser_start", { title: "t", startUrl: "https://evil.test/", allowDomains: ["127.0.0.1"] });
    assert.equal(badStart.isError, true);
    assert.equal(badStart.json.errors[0].code, "domain_not_allowed");
  } finally {
    c.close();
    await h.close();
  }
});
