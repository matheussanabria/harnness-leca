// @ts-check
"use strict";
// EP-28.08 security: roots, escapes (.., links), file type, probe. Nothing is read before the path is accepted.
const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { checkImport } = require("../ui/server/services/video-import-check.service");
const { importRoots } = require("../ui/server/services/video-import-roots.service");
const { ProbeError } = require("../ui/server/services/video-probe.service");

const base = fs.mkdtempSync(path.join(os.tmpdir(), "video-import-sec-"));
after(() => fs.rmSync(base, { recursive: true, force: true }));

const root = path.join(base, "raiz");
const root2 = path.join(base, "raiz-irma"); // shares the "raiz" prefix with the root
const outside = path.join(base, "fora");
const dir = path.join(base, "video");
for (const d of [root, root2, outside, path.join(dir, "bruto")]) fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(root, "ok.mp4"), "video");
fs.writeFileSync(path.join(root2, "vizinho.mp4"), "video");
fs.writeFileSync(path.join(outside, "segredo.mp4"), "video");
fs.writeFileSync(path.join(root, "notas.txt"), "texto");
fs.writeFileSync(path.join(root, "falso.mp4"), "nao e video");
fs.mkdirSync(path.join(root, "pasta.mp4"));
const env = { HARNESS_VIDEO_IMPORT_ROOTS: root };

const makeProbe = (spy) => async (file) => { spy.calls.push(file); return { probe: { durationMs: 1 }, warnings: [] }; };
const check = (filePath, extra = {}) => {
  const spy = { calls: [] };
  return { spy, result: checkImport({ filePath, dir, env, probe: makeProbe(spy), ...extra }) };
};
const refused = async (filePath, code, extra) => {
  const { spy, result } = check(filePath, extra);
  await assert.rejects(result, (err) => err.code === code, `${filePath} -> ${code}`);
  assert.equal(spy.calls.length, 0, "the probe (first read of the content) must not run");
};

test("CP-04 fora das raizes e recusado e o conteudo nao e lido", async () => {
  const realReadStream = fs.createReadStream;
  const realReadFile = fs.readFileSync;
  const realOpen = fs.openSync;
  const reads = [];
  fs.createReadStream = (...a) => { reads.push(String(a[0])); return realReadStream(...a); };
  fs.readFileSync = (...a) => { reads.push(String(a[0])); return realReadFile(...a); };
  fs.openSync = (...a) => { reads.push(String(a[0])); return realOpen(...a); };
  try {
    await refused(path.join(outside, "segredo.mp4"), "outside_roots");
  } finally {
    fs.createReadStream = realReadStream;
    fs.readFileSync = realReadFile;
    fs.openSync = realOpen;
  }
  assert.deepEqual(reads, [], "no content read");
});

test("CP-04 tentativas de escapar: .., prefixo parecido, relativo, vazio, byte nulo, inexistente", async () => {
  await refused(path.join(root, "..", "fora", "segredo.mp4"), "outside_roots");
  await refused(`${root}${path.sep}..${path.sep}fora${path.sep}segredo.mp4`, "outside_roots");
  await refused(path.join(root2, "vizinho.mp4"), "outside_roots");
  await refused(path.join(outside, "nao-existe.mp4"), "outside_roots");
  await refused("ok.mp4", "outside_roots");
  await refused(path.join("..", "fora", "segredo.mp4"), "outside_roots");
  await refused("", "outside_roots");
  await refused(`${path.join(root, "ok.mp4")}\u0000.txt`, "outside_roots");
  await refused(root, "outside_roots"); // the root itself is not a file inside it
  await refused(path.join(root, "nao-existe.mp4"), "not_a_file");
});

test("CP-04 caminho com .. que volta para dentro da raiz vale pelo caminho real", async () => {
  const { spy, result } = check(path.join(root, "..", "raiz", "ok.mp4"));
  assert.equal((await result).name, "ok.mp4");
  assert.equal(spy.calls.length, 1);
});

/** Creates a file symlink; returns false on EPERM (Windows without the privilege). */
function tryFileLink(target, link) {
  try { fs.symlinkSync(target, link, "file"); return true; } catch (err) {
    if (/** @type {any} */ (err).code !== "EPERM") throw err;
    return false;
  }
}

test("CP-05 link dentro da raiz que aponta para fora e recusado", async (t) => {
  const link = path.join(root, "atalho.mp4");
  let kind = tryFileLink(path.join(outside, "segredo.mp4"), link) ? "file symlink" : null;
  let filePath = link;
  if (!kind) {
    const dirLink = path.join(root, "atalho-pasta");
    try { fs.symlinkSync(outside, dirLink, "junction"); kind = "directory junction"; filePath = path.join(dirLink, "segredo.mp4"); } catch { /* both failed */ }
  }
  if (!kind) return t.skip("sem permissao para criar link simbolico nem juncao");
  t.diagnostic(`CP-05 used a ${kind}`);
  await refused(filePath, "outside_roots");
  const inner = path.join(root, "interno.mp4"); // a link that stays inside the root is fine
  if (tryFileLink(path.join(root, "ok.mp4"), inner)) {
    assert.equal((await check(inner).result).realPath, fs.realpathSync.native(path.join(root, "ok.mp4")));
  }
});

test("CP-05 raiz configurada como link vale pelo caminho real", async (t) => {
  const rootLink = path.join(base, "raiz-link");
  try { fs.symlinkSync(root, rootLink, "junction"); } catch { return t.skip("sem juncao"); }
  const linked = { HARNESS_VIDEO_IMPORT_ROOTS: rootLink };
  assert.deepEqual(importRoots(linked).roots, [fs.realpathSync.native(root)]);
  const spy = { calls: [] };
  await checkImport({ filePath: path.join(root, "ok.mp4"), dir, env: linked, probe: makeProbe(spy) });
  assert.equal(spy.calls.length, 1);
});

test("CP-06 arquivo que nao e video e recusado com o motivo", async () => {
  await refused(path.join(root, "notas.txt"), "not_a_video");
  await refused(path.join(root, "pasta.mp4"), "not_a_file");
  // a fake .mp4: the extension passes and the probe says it is not media
  const probe = async () => { throw new ProbeError("not_media", "O arquivo nao parece um video valido: invalid data"); };
  await assert.rejects(checkImport({ filePath: path.join(root, "falso.mp4"), dir, env, probe }), (err) => err instanceof ProbeError && err.code === "not_media");
  const tooLong = async () => { throw new ProbeError("too_long", "longo"); }; // limits come from the probe (EP-28.07)
  await assert.rejects(checkImport({ filePath: path.join(root, "ok.mp4"), dir, env, probe: tooLong }), (err) => err.code === "too_long");
  // A typed name always takes the extension of the real file: "ok.txt" is saved as "ok.txt.mp4".
  const named = await checkImport({ filePath: path.join(root, "ok.mp4"), dir, env, probe: async () => ({ probe: {}, warnings: [] }), name: "ok.txt" });
  assert.equal(named.name, "ok.txt.mp4");
});

test("CP-09 raizes nao configuradas: tudo e recusado com instrucao", async () => {
  for (const value of [undefined, "", "  ;  ", path.join(base, "nao-existe"), "relativa/pasta"]) {
    const spy = { calls: [] };
    await assert.rejects(
      checkImport({ filePath: path.join(root, "ok.mp4"), dir, env: { HARNESS_VIDEO_IMPORT_ROOTS: value }, probe: makeProbe(spy) }),
      (err) => err.code === "import_disabled" && /HARNESS_VIDEO_IMPORT_ROOTS/.test(err.message),
      String(value),
    );
    assert.equal(spy.calls.length, 0);
  }
});

test("CP-09 raizes invalidas viram aviso e as validas continuam", () => {
  const out = importRoots({ HARNESS_VIDEO_IMPORT_ROOTS: `relativa;${root};${path.join(base, "sumiu")};${root}` });
  assert.deepEqual(out.roots, [fs.realpathSync.native(root)]);
  assert.equal(out.warnings.length, 2);
});
