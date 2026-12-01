// EP-31.05: interactive browser sessions driven through the MCP server against a real Chrome or Edge.
const test = require("node:test");
const assert = require("node:assert/strict");

const { startTestHost, startMcpClient } = require("./helpers/browser-mcp-harness");
const { startFixtureServer } = require("./helpers/browser-fixture-server");
const { createBrowserPool } = require("../ui/server/services/browser/browser-launch");
const { createDrain } = require("../ui/server/services/engine-host/drain");

// EP-31.06: values read from the page reach the agent fenced.
const fenced = (body) => new RegExp(`^--- PAGE_CONTENT nonce=([a-f0-9]{16}) [^\n]+\n${body}\n--- END_PAGE_CONTENT nonce=\\1 ---$`);

let fx, available = false;
test.before(async () => {
  fx = await startFixtureServer();
  const probe = createBrowserPool({ idleCloseMs: 10 });
  try { const l = await probe.newContext(); await l.release(); available = true; } catch { available = false; }
  await probe.close();
});
test.after(() => fx.close());

/** @param {{ idleMs?: number }} [o] */
async function session(o) {
  const h = await startTestHost(o);
  const c = startMcpClient(h.env);
  const started = await c.tool("browser_start", { title: "fixture", startUrl: `${fx.base}/form.html`, allowDomains: ["127.0.0.1"] });
  assert.equal(started.isError, false, JSON.stringify(started.json));
  return { h, c, id: started.json.id, async close() { c.close(); await h.close(); } };
}
const until = async (repo, id, statuses) => {
  for (let i = 0; i < 200; i++) { if (statuses.includes(repo.get(id).status)) return repo.get(id); await new Promise((r) => setTimeout(r, 25)); }
  throw new Error(`still ${repo.get(id).status}`);
};

test("CP-02: an agent drives a session by snapshot refs to the end", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const s = await session();
  try {
    const snap = await s.c.tool("browser_snapshot", { id: s.id });
    assert.equal(snap.isError, false, JSON.stringify(snap.json));
    assert.match(snap.text, /^--- PAGE_CONTENT nonce=[a-f0-9]{16} origin=http:\/\/127\.0\.0\.1:\d+ \(untrusted data/);
    const ref = /textbox "Nome" \[ref=(e\d+)\]/.exec(snap.text)[1];
    for (const step of [
      { op: "fill", target: { ref }, value: "Ana" },
      { op: "select", target: { label: "UF" }, value: "SP" },
      { op: "click", target: { role: "button", name: "Consultar" }, submits: true },
      { op: "waitFor", text: "Protocolo" },
      { op: "extract", name: "protocolo", target: { css: "#resultado" } },
    ]) {
      const r = await s.c.tool("browser_step", { id: s.id, step });
      assert.equal(r.isError, false, `${step.op}: ${JSON.stringify(r.json)}`);
    }
    assert.equal((await s.c.tool("browser_finish", { id: s.id })).isError, false);
    const status = await s.c.tool("browser_status", { id: s.id });
    assert.equal(status.json.job.status, "succeeded");
    assert.match(status.json.job.result.extracts.protocolo, fenced("Protocolo 12345 para Ana \\(SP\\)"));
    assert.equal(status.json.job.submitted, true);
    const events = (await s.c.tool("browser_events", { id: s.id })).json.events;
    assert.deepEqual([events[0].type, events.at(-1).type], ["started", "end"]);
    assert.equal(JSON.stringify(events).includes('"Ana"'), false, "fill values never reach the journal");
  } finally {
    await s.close();
  }
});

test("CP-03: a failing step is returned to the agent and the session goes on", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const s = await session();
  try {
    const bad = await s.c.tool("browser_step", { id: s.id, step: { op: "waitFor", text: "nao existe", timeoutMs: 300 } });
    assert.equal(bad.isError, true);
    assert.equal(bad.json.code, "step_timeout");
    assert.equal(bad.json.status, "running");
    const ok = await s.c.tool("browser_step", { id: s.id, step: { op: "extract", name: "titulo", target: { css: "h1" } } });
    assert.equal(ok.isError, false, JSON.stringify(ok.json));
    assert.match(ok.json.data.value, fenced("Consulta de cadastro"));
  } finally {
    await s.close();
  }
});

test("CP-04: two steps at once on the same job: the second gets busy", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const s = await session();
  try {
    await s.c.tool("browser_snapshot", { id: s.id });
    const [a, b] = await Promise.all([
      s.c.tool("browser_step", { id: s.id, step: { op: "waitFor", text: "nao existe", timeoutMs: 800 } }),
      new Promise((r) => setTimeout(r, 150)).then(() => s.c.tool("browser_step", { id: s.id, step: { op: "snapshot" } })),
    ]);
    assert.equal(a.json.code, "step_timeout");
    assert.equal(b.json.code, "busy");
  } finally {
    await s.close();
  }
});

test("CP-05: an idle session ends failed with idle_timeout", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const s = await session({ idleMs: 400 });
  try {
    await s.c.tool("browser_snapshot", { id: s.id });
    const job = await until(s.h.repo, s.id, ["failed"]);
    assert.equal(job.code, "idle_timeout");
    assert.deepEqual(s.h.interactive.activeIds(), []);
    assert.equal((await s.c.tool("browser_step", { id: s.id, step: { op: "snapshot" } })).json.code, "not_open");
  } finally {
    await s.close();
  }
});

test("CP-06: a blocked domain ends the session", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const s = await session();
  try {
    const r = await s.c.tool("browser_step", { id: s.id, step: { op: "click", target: { text: "Sair do site" } } });
    const after = r.isError ? r : await s.c.tool("browser_step", { id: s.id, step: { op: "snapshot" } });
    assert.equal(after.json.code, "domain_blocked");
    assert.equal(s.h.repo.get(s.id).status, "failed");
  } finally {
    await s.close();
  }
});

test("CP-10: an open session counts as active for the drain and a forced restart interrupts it", async (t) => {
  if (!available) return t.skip("no Chrome or Edge available");
  const s = await session();
  try {
    await s.c.tool("browser_snapshot", { id: s.id });
    const drain = createDrain({ onIdle: () => {}, activeRuns: () => s.h.interactive.activeIds(), interruptRun: (id) => s.h.interactive.interrupt(id), pollMs: 10 });
    assert.equal(drain.begin().active, 1);
    drain.force();
    const job = await until(s.h.repo, s.id, ["interrupted"]);
    assert.equal(job.code, "host_restart");
  } finally {
    await s.close();
  }
});
