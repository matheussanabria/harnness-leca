// EP-31.06: operator policy rules, the filtering proxy and refusal at job creation. No browser needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const { createPolicy, HARNESS_PORTS } = require("../ui/server/services/browser/browser-policy");
const { startPolicyProxy } = require("../ui/server/services/browser/browser-proxy");
const { startTestHost, startMcpClient } = require("./helpers/browser-mcp-harness");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "browser-rules-"));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const NAMES = { "interno.exemplo": ["10.1.2.3"], "publico.exemplo": ["93.184.216.34"], "volta.exemplo": ["127.0.0.1"], localhost: ["127.0.0.1"] };
const lookup = async (host) => { if (!NAMES[host]) throw new Error("ENOTFOUND"); return NAMES[host]; };
let n = 0;
function policyWith(content) {
  const file = path.join(dir, `policy-${++n}.json`);
  if (content !== undefined) fs.writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return createPolicy({ file, lookup, env: { PORT: "4399" } });
}

test("CP-02: the Harness's own ports are refused on every local address", async () => {
  const policy = policyWith();
  for (const port of [...HARNESS_PORTS, 4399]) {
    for (const host of ["localhost", "127.0.0.1", "127.8.8.8", "[::1]", "0.0.0.0", "[::ffff:127.0.0.1]", "volta.exemplo"]) {
      const v = await policy.check(host, port);
      assert.equal(v.code, "policy_blocked", `${host}:${port}`);
    }
  }
  assert.equal((await policy.check("127.0.0.1", 5173)).ok, true, "other local ports stay open");
  assert.equal((await policy.check("publico.exemplo", 4321)).ok, true, "the port rule is about this machine only");
});

test("CP-02: a job that names a Harness port is refused with policy_blocked and the error path", async () => {
  const h = await startTestHost();
  const c = startMcpClient(h.env);
  try {
    const r = await c.tool("browser_start", { title: "ui", mode: "script", startUrl: "http://localhost:4321/", allowDomains: ["localhost", "127.0.0.1"], steps: [{ op: "goto", url: "http://127.0.0.1:20128/" }] });
    assert.equal(r.isError, true);
    assert.equal(r.json.code, "policy_blocked");
    assert.deepEqual(r.json.errors.map((e) => e.path), ["startUrl", "steps[0].url"]);
    assert.deepEqual(h.repo.list({}), [], "nothing is queued");
  } finally {
    c.close();
    await h.close();
  }
});

test("CP-03: private addresses need the operator to list them", async () => {
  const closed = policyWith();
  for (const host of ["10.0.0.5", "172.16.1.1", "192.168.0.10", "169.254.169.254", "100.64.0.1", "[fd00::1]", "[fe80::1]", "interno.exemplo", "volta.exemplo"]) {
    assert.equal((await closed.check(host, 443)).code, "policy_blocked", host);
  }
  assert.equal((await closed.check("publico.exemplo", 443)).ok, true);
  assert.equal((await closed.check("nao-existe.exemplo", 443)).code, "unresolved");
  const open = policyWith({ allowPrivate: ["interno.exemplo", "192.168.0.0/24"] });
  assert.equal((await open.check("interno.exemplo", 443)).ok, true);
  assert.equal((await open.check("192.168.0.10", 443)).ok, true);
  assert.equal((await open.check("192.168.1.10", 443)).code, "policy_blocked");
  const refused = await closed.checkJob({ startUrl: "https://interno.exemplo/a", steps: [] });
  assert.deepEqual(refused.map((e) => [e.path, e.code]), [["startUrl", "policy_blocked"]]);
});

test("CP-03: blocked domains and local ports listed by the operator are refused", async () => {
  const policy = policyWith({ blockedDomains: ["publico.exemplo"], blockedLocalPorts: [5432] });
  assert.equal((await policy.check("publico.exemplo", 443)).code, "policy_blocked");
  assert.equal((await policy.check("127.0.0.1", 5432)).code, "policy_blocked");
});

test("CP-04: an unreadable or unknown policy refuses everything", async () => {
  for (const content of ["{ not json", { allow: [] }, { blockedLocalPorts: ["80"] }, { allowPrivate: ["10.0.0.0/99"] }]) {
    const policy = policyWith(content);
    assert.equal((await policy.check("publico.exemplo", 443)).code, "policy_unavailable", JSON.stringify(content));
    assert.equal((await policy.checkJob({ startUrl: "https://publico.exemplo/" }))[0].code, "policy_unavailable");
  }
});

test("CP-02: the proxy refuses a blocked target for plain requests and for tunnels", async () => {
  const target = http.createServer((_req, res) => res.end("alcancado"));
  await new Promise((r) => target.listen(0, "127.0.0.1", r));
  const { port } = target.address();
  const proxy = await startPolicyProxy(policyWith({ blockedLocalPorts: [port] }));
  const open = await startPolicyProxy(policyWith());
  const through = (p, headers) => new Promise((resolve, reject) => {
    const u = new URL(p.url);
    const socket = net.connect(Number(u.port), u.hostname, () => socket.write(headers));
    let out = "";
    socket.on("data", (d) => { out += d; if (out.includes("\r\n\r\n")) setTimeout(() => { socket.destroy(); resolve(out); }, 100); });
    socket.on("error", reject);
  });
  const get = `GET http://127.0.0.1:${port}/ HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`;
  const tunnel = `CONNECT 127.0.0.1:${port} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\n\r\n`;
  try {
    assert.match(await through(proxy, get), /^HTTP\/1\.1 403/);
    assert.match(await through(proxy, tunnel), /^HTTP\/1\.1 403/);
    assert.match(await through(open, get), /alcancado/);
    assert.match(await through(open, tunnel), /^HTTP\/1\.1 200/);
  } finally {
    await proxy.close();
    await open.close();
    await new Promise((r) => target.close(r));
  }
});
