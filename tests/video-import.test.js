// @ts-check
"use strict";
// EP-28.08: import of a recording on disk into bruto/ (transfer, collision, hash). Security cases: video-import-security.test.js.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { checkImport, importFileName } = require("../ui/server/services/video-import-check.service");
const { transferImport, sha256File } = require("../ui/server/services/video-import-transfer.service");

const base = fs.mkdtempSync(path.join(os.tmpdir(), "video-import-"));
after(() => fs.rmSync(base, { recursive: true, force: true }));

let counter = 0;
/** Fresh root with one file and a fresh video folder. */
function setup(bytes = Buffer.from("conteudo do video")) {
  const n = ++counter;
  const root = path.join(base, `raiz${n}`);
  const dir = path.join(base, `video${n}`);
  for (const sub of ["bruto", "trabalho"]) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  fs.mkdirSync(root, { recursive: true });
  const file = path.join(root, "gravacao.mp4");
  fs.writeFileSync(file, bytes);
  const env = { HARNESS_VIDEO_IMPORT_ROOTS: root };
  const probe = async () => ({ probe: { durationMs: 1000 }, warnings: [] });
  return { root, dir, file, env, probe };
}
const exdev = () => { throw Object.assign(new Error("cross-device"), { code: "EXDEV" }); };
const run = (s, extra = {}) => checkImport({ filePath: s.file, dir: s.dir, env: s.env, probe: s.probe, name: extra.name })
  .then((checked) => transferImport({ dir: s.dir, ...checked, ...extra }));
const readOrigin = (dir) => JSON.parse(fs.readFileSync(path.join(dir, "trabalho", "origem.json"), "utf8"));

test("CP-01 mesmo volume vira link fisico e grava origem.json", async () => {
  const s = setup();
  const r = await run(s);
  assert.equal(r.method, "hardlink");
  const target = path.join(s.dir, "bruto", "gravacao.mp4");
  assert.equal(fs.statSync(target).ino, fs.statSync(s.file).ino);
  assert.ok(fs.statSync(target).nlink >= 2);
  const origin = readOrigin(s.dir);
  assert.equal(origin.schema, "video-origin@1");
  assert.equal(origin.method, "hardlink");
  assert.equal(origin.name, "gravacao.mp4");
  assert.equal(origin.sizeBytes, 17);
  assert.equal(origin.originalPath, fs.realpathSync.native(s.file));
  await r.hashDone;
});

test("CP-02 outro volume (EXDEV) copia em streaming e o progresso chega a 100%", async () => {
  const s = setup(Buffer.alloc(300000, 7));
  const seen = [];
  const r = await run(s, { link: exdev, onProgress: (p) => seen.push(p) });
  assert.equal(r.method, "copy");
  const target = path.join(s.dir, "bruto", "gravacao.mp4");
  assert.deepEqual(fs.readFileSync(target), fs.readFileSync(s.file));
  assert.notEqual(fs.statSync(target).ino, fs.statSync(s.file).ino);
  assert.ok(seen.length > 1);
  assert.equal(seen.at(-1).percent, 100);
  assert.equal(seen.at(-1).copiedBytes, 300000);
  assert.ok(seen.every((p, i) => i === 0 || p.percent >= seen[i - 1].percent));
  assert.equal(readOrigin(s.dir).method, "copy");
  assert.deepEqual(fs.readdirSync(path.join(s.dir, "bruto")), ["gravacao.mp4"]);
  await r.hashDone;
});

test("CP-03 cancelar a copia remove o parcial e deixa bruto/ limpo", async () => {
  const s = setup(Buffer.alloc(2 * 1024 * 1024, 1));
  const controller = new AbortController();
  await assert.rejects(
    run(s, { link: exdev, signal: controller.signal, onProgress: () => controller.abort() }),
    (err) => err.code === "import_aborted",
  );
  assert.deepEqual(fs.readdirSync(path.join(s.dir, "bruto")), []);
  assert.equal(fs.existsSync(path.join(s.dir, "trabalho", "origem.json")), false);
  assert.ok(fs.existsSync(s.file), "the original is never touched");
});

test("CP-03 falha de copia tambem nao deixa arquivo temporario", async () => {
  const s = setup();
  const copy = async (_src, dest) => { fs.writeFileSync(dest, "parcial"); throw new Error("disco cheio"); };
  await assert.rejects(run(s, { link: exdev, copy }), (err) => err.code === "import_failed");
  assert.deepEqual(fs.readdirSync(path.join(s.dir, "bruto")), []);
});

test("CP-07 nome ja existente: file_exists e o arquivo existente nao muda", async () => {
  const s = setup();
  const existing = path.join(s.dir, "bruto", "gravacao.mp4");
  fs.writeFileSync(existing, "ja estava aqui");
  await assert.rejects(run(s), (err) => err.code === "file_exists");
  assert.equal(fs.readFileSync(existing, "utf8"), "ja estava aqui");
  assert.equal(fs.existsSync(path.join(s.dir, "trabalho", "origem.json")), false);
  const r = await run(s, { name: "outra.mp4" }); // --name chooses another name
  assert.equal(r.file, "bruto/outra.mp4");
  await r.hashDone;
});

test("import name is made safe: missing or wrong extension, odd characters (CP-07 follow-up)", () => {
  const src = "C:\\Lives\\vidssave.com GTA 6 VAMOS ZERAR HOJE_ by Logitech G 480P.mp4";
  assert.equal(importFileName("live-gta", src, src), "live-gta.mp4", "the reported case: a name without extension");
  assert.equal(importFileName(undefined, "/lives/a b_c.mp4", "/lives/a b_c.mp4"), "a b_c.mp4");
  assert.equal(importFileName("live.MKV", src, src), "live.mp4", "the extension follows the real file");
  assert.equal(importFileName("Live: GTA 6 | parte #1?", src, src), "Live- GTA 6 - parte -1.mp4");
  assert.equal(importFileName("  _live  ", src, src), "live.mp4");
  assert.equal(importFileName("x".repeat(300), src, src)?.length, 120);
  for (const bad of ["../x", "a/b", "a\\b", "...", "?!", ""]) assert.equal(importFileName(bad, src, src), null, bad);
});

test("CP-07 nome invalido em --name e recusado (invalid_name)", async () => {
  const s = setup();
  for (const name of ["../fora.mp4", "a/b.mp4", "a\\b.mp4", "..mp4", "-", ""]) {
    await assert.rejects(checkImport({ filePath: s.file, dir: s.dir, env: s.env, probe: s.probe, name }), (err) => err.code === "invalid_name", name);
  }
  assert.deepEqual(fs.readdirSync(path.join(s.dir, "bruto")), []);
});

test("CP-08 hash em segundo plano: fonte usavel antes, origem.json ganha o sha256 depois", async () => {
  const s = setup(Buffer.from("abc"));
  let release = () => {};
  const gate = new Promise((resolve) => { release = resolve; });
  const hash = async (file) => { await gate; return sha256File(file); };
  const r = await run(s, { hash });
  assert.equal(readOrigin(s.dir).sha256, null);
  assert.ok(fs.existsSync(path.join(s.dir, "bruto", "gravacao.mp4")), "usable before the hash");
  release();
  const { sha256 } = await r.hashDone;
  assert.equal(sha256, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const done = readOrigin(s.dir);
  assert.equal(done.sha256, sha256);
  assert.ok(done.hashedAt);
  assert.equal(done.method, "hardlink");
});

test("CP-08 falha no hash nao derruba a importacao", async () => {
  const s = setup();
  const r = await run(s, { hash: async () => { throw new Error("leitura"); } });
  assert.deepEqual(await r.hashDone, { sha256: null });
  assert.equal(readOrigin(s.dir).sha256, null);
});
