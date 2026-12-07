// EP-38.11: street map tiles go through the server cache; the provider is never called twice for a fresh tile.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createTileService, validTile } = require("../ui/server/services/business/tiles.service");

const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "harness-tiles-test-"));
const ok = (seen) => async (url, init) => {
  seen.push({ url, ua: init.headers["user-agent"] });
  return { ok: true, status: 200, headers: { get: () => "image/png" }, arrayBuffer: async () => PNG.buffer.slice(PNG.byteOffset, PNG.byteOffset + PNG.length) };
};

test("38.11 CP-01: a tile is fetched once, identified, and then served from the disk cache", async () => {
  const dir = tmp();
  const seen = [];
  try {
    const svc = createTileService({ dir, fetchImpl: ok(seen), endpoint: "https://tiles.test" });
    const first = await svc.get(14, 4000, 6000);
    assert.equal(first.cached, false);
    assert.deepEqual(first.png, PNG);
    assert.equal(seen[0].url, "https://tiles.test/14/4000/6000.png");
    assert.match(seen[0].ua, /^harness-business\//, "the provider is told which app is asking");
    const second = await svc.get(14, 4000, 6000);
    assert.equal(second.cached, true);
    assert.equal(seen.length, 1, "no second call");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("38.11 CP-02: an expired tile is fetched again, and a stale one still serves when the provider is down", async () => {
  const dir = tmp();
  const seen = [];
  let clock = Date.now();
  try {
    const svc = createTileService({ dir, fetchImpl: ok(seen), now: () => clock, ttlMs: 1000 });
    await svc.get(3, 1, 1);
    clock += 5000;
    assert.equal((await svc.get(3, 1, 1)).cached, false);
    assert.equal(seen.length, 2);
    clock += 5000;
    const down = createTileService({ dir, fetchImpl: async () => { throw new Error("offline"); }, now: () => clock, ttlMs: 1000 });
    const stale = await down.get(3, 1, 1);
    assert.equal(stale.cached, true);
    await assert.rejects(down.get(3, 2, 2), (e) => e.status === 502);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("38.11: only real tiles are accepted and a non-image answer is not cached", async () => {
  assert.equal(validTile(14, 100, 100), true);
  assert.equal(validTile(20, 0, 0), false, "zoom above 19");
  assert.equal(validTile(3, 8, 0), false, "x outside the world");
  assert.equal(validTile(3, 1.5, 0), false);
  const dir = tmp();
  try {
    const html = async () => ({ ok: true, status: 200, headers: { get: () => "text/html" }, arrayBuffer: async () => new ArrayBuffer(4) });
    const svc = createTileService({ dir, fetchImpl: html });
    await assert.rejects(svc.get(3, 1, 1), (e) => e.status === 502);
    await assert.rejects(svc.get(30, 0, 0), (e) => e.status === 400);
    assert.equal(fs.existsSync(path.join(dir, "3")), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
