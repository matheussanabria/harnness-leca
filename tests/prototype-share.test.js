// Share links: token service (expiry, revoke, limits) and the public `/s/<token>/` route through the real server,
// with requests that imitate the Cloudflare tunnel (proxy headers, foreign Host, no PIN).
const os = require("os");
const fs = require("fs");
const path = require("path");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "harness-share-"));
process.env.HARNESS_PIN = "654321";
process.env.HARNESS_SHARES_FILE = path.join(tmp, "shares.json");
process.env.HARNESS_PROJECTS_DIR = path.join(tmp, "projects");
const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const Shares = require("../ui/server/services/prototype-share.service");
const { createServer } = require("../ui/server");

const SLUG = "demo";
const protoDir = path.join(tmp, "projects", SLUG, "design", "prototypes", "landing");
fs.mkdirSync(path.join(protoDir, "screens"), { recursive: true });
fs.writeFileSync(path.join(protoDir, "proto.json"), JSON.stringify({ id: "landing", title: "Landing", screens: [{ id: "home", file: "screens/home.html" }] }));
fs.writeFileSync(path.join(protoDir, "screens", "home.html"), "<h1>Olá compartilhado</h1>");

let n = 0;
async function withServer(fn) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try { await fn(server.address().port); } finally { server.closeAllConnections(); await new Promise((r) => server.close(r)); }
}
function request(port, { method = "GET", p = "/", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path: p, headers }, (res) => {
      let text = "";
      res.on("data", (c) => (text += c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on("error", reject);
    req.end();
  });
}
const viaTunnel = () => { const ip = `203.0.113.${++n}`; return { host: "abcd.trycloudflare.com", "cf-connecting-ip": ip, "x-forwarded-for": ip }; };

test("service: token is unguessable, expires and can be revoked", () => {
  const a = Shares.createShare({ slug: SLUG, protoId: "landing", ttlHours: 1 });
  assert.match(a.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(Shares.resolveShare(a.token).protoId, "landing");
  assert.equal(Shares.resolveShare(`${a.token.slice(0, -1)}x`), null);
  assert.equal(Shares.resolveShare("curto"), null);
  assert.equal(Shares.listShares(SLUG, "landing").length >= 1, true);
  assert.equal(Shares.revokeShare(SLUG, "landing", a.id), true);
  assert.equal(Shares.resolveShare(a.token), null);
  assert.equal(Shares.revokeShare(SLUG, "landing", a.id), false);
});

test("service: an unknown lifetime falls back to the default and bad ids are refused", () => {
  const link = Shares.createShare({ slug: SLUG, protoId: "landing", ttlHours: 9999 });
  const hours = (Date.parse(link.expiresAt) - Date.parse(link.createdAt)) / 3600000;
  assert.equal(hours, Shares.DEFAULT_TTL_HOURS);
  assert.throws(() => Shares.createShare({ slug: "../x", protoId: "landing" }));
});

test("service: an expired link stops resolving", () => {
  const link = Shares.createShare({ slug: SLUG, protoId: "landing", ttlHours: 1 });
  const file = process.env.HARNESS_SHARES_FILE;
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  data.links.find((l) => l.id === link.id).expiresAt = new Date(Date.now() - 1000).toISOString();
  fs.writeFileSync(file, JSON.stringify(data));
  assert.equal(Shares.resolveShare(link.token), null);
});

test("HTTP: the token alone opens the prototype through the tunnel, with no PIN, read-only and sandboxed", async () => {
  const link = Shares.createShare({ slug: SLUG, protoId: "landing" });
  await withServer(async (port) => {
    const view = await request(port, { p: `/s/${link.token}/`, headers: viaTunnel() });
    assert.equal(view.status, 200);
    assert.match(view.text, /Olá compartilhado/);
    assert.match(view.headers["content-security-policy"], /sandbox allow-scripts/);
    assert.match(view.headers["x-robots-tag"], /noindex/);
    assert.equal(view.headers["cache-control"], "no-store");

    const noSlash = await request(port, { p: `/s/${link.token}`, headers: viaTunnel() });
    assert.equal(noSlash.status, 302);
    assert.equal(noSlash.headers.location, `/s/${link.token}/`);
  });
});

test("HTTP: a share token opens nothing else; wrong token, other paths and writes are refused", async () => {
  const link = Shares.createShare({ slug: SLUG, protoId: "landing" });
  await withServer(async (port) => {
    assert.equal((await request(port, { p: "/api/state", headers: viaTunnel() })).status, 401);
    assert.equal((await request(port, { p: `/s/${link.token}/extra.html`, headers: viaTunnel() })).status, 404);
    assert.equal((await request(port, { p: `/s/${"a".repeat(43)}/`, headers: viaTunnel() })).status, 404);
    assert.ok([403, 405].includes((await request(port, { method: "POST", p: `/s/${link.token}/`, headers: viaTunnel() })).status));
    Shares.revokeShare(SLUG, "landing", link.id);
    assert.equal((await request(port, { p: `/s/${link.token}/`, headers: viaTunnel() })).status, 404);
  });
});

test("HTTP: repeated wrong tokens from one client are throttled", async () => {
  await withServer(async (port) => {
    const headers = viaTunnel();
    let last = 0;
    for (let i = 0; i < 25; i++) last = (await request(port, { p: `/s/${"b".repeat(43)}/`, headers })).status;
    assert.equal(last, 429);
  });
});

test("HTTP: the tunnel can only be started from this computer", async () => {
  await withServer(async (port) => {
    const ip = viaTunnel();
    const res = await request(port, { method: "POST", p: "/api/share/tunnel/start", headers: { ...ip, origin: `http://${ip.host}`, "content-type": "application/json" } });
    assert.equal(res.status, 401);
  });
});

test("HTTP: the management API creates, lists and revokes from this computer", async () => {
  await withServer(async (port) => {
    const base = `/api/project/${SLUG}/design/prototypes/landing/share`;
    const h = { origin: `http://127.0.0.1:${port}`, "content-type": "application/json" };
    const created = await request(port, { method: "POST", p: base, headers: h });
    assert.equal(created.status, 200);
    const link = JSON.parse(created.text).links[0];
    assert.match(link.path, /^\/s\/[A-Za-z0-9_-]{43}\/$/);
    const list = await request(port, { p: base });
    assert.equal(JSON.parse(list.text).links.some((l) => l.id === link.id), true);
    const revoked = await request(port, { method: "POST", p: `${base}/${link.id}/revoke`, headers: h });
    assert.equal(revoked.status, 200);
    assert.equal(JSON.parse(revoked.text).links.some((l) => l.id === link.id), false);
  });
});
