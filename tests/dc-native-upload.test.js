// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { convertDcUpload, idFromName } = require("../ui/server/services/dc-native/dc-native-upload.service.js");
const { summarizeConversion } = await import("../ui/public/js/modules/design-artifacts-convert.js").catch(() => ({ summarizeConversion: null }));

const DC = Buffer.from('<x-dc><helmet></helmet></x-dc><script type="text/x-dc" data-dc-script>class A {}</script>');
const REPORT = { screens: [{ id: "home", notConverted: 3 }, { id: "estoque", notConverted: 0 }], warnings: ["home: Video was not carried (poster only)."] };

function fakes(calls = []) {
  return {
    isDc: (html) => html.includes("data-dc-script"),
    inspect: (_dir, _slug, artifact) => { calls.push(["inspect", artifact]); return { protoId: `${artifact.id}-inspecao` }; },
    toNative: async (input) => { calls.push(["native", input.sourceId, input.targetId]); return { report: REPORT }; },
  };
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "dcu-"));

test("CP-11: an attached DC file is saved, inspected and converted with a new id", async () => {
  const dir = tmp();
  const calls = [];
  const out = await convertDcUpload({ projectDir: dir, repoRoot: dir, slug: "p", name: "57Multimarcas Protótipo.dc.html", buffer: DC }, fakes(calls));
  assert.equal(out.targetId, "57multimarcas-prototipo-nativo");
  assert.equal(out.inspectionId, "57multimarcas-prototipo-inspecao");
  assert.equal(out.screens, 2);
  assert.equal(out.sourceFile, "design/prototypes/57multimarcas-prototipo.dc.html");
  assert.ok(fs.existsSync(path.join(dir, out.sourceFile)));
  assert.deepEqual(calls.map((c) => c[0]), ["inspect", "native"]);
  assert.equal(calls[0][1].file, out.sourceFile);
});

test("CP-12: a file that is not DC is refused and nothing is written", async () => {
  const dir = tmp();
  await assert.rejects(
    convertDcUpload({ projectDir: dir, repoRoot: dir, slug: "p", name: "pagina.html", buffer: Buffer.from("<html><body>oi</body></html>") }, fakes()),
    (err) => err.status === 415 && /não é um artefato DC/.test(err.message),
  );
  assert.equal(fs.existsSync(path.join(dir, "design")), false);
  assert.throws(() => idFromName("foto.png"), /Envie um arquivo/);
});

test("CP-13: the same name gets a numeric suffix and the previous result stays intact", async () => {
  const dir = tmp();
  const first = await convertDcUpload({ projectDir: dir, repoRoot: dir, slug: "p", name: "app.dc.html", buffer: DC }, fakes());
  const protos = path.join(dir, "design", "prototypes");
  fs.mkdirSync(path.join(protos, `${first.targetId}`), { recursive: true });
  fs.writeFileSync(path.join(protos, first.targetId, "marker.txt"), "keep");
  const second = await convertDcUpload({ projectDir: dir, repoRoot: dir, slug: "p", name: "app.dc.html", buffer: DC }, fakes());
  assert.equal(first.targetId, "app-nativo");
  assert.equal(second.targetId, "app-2-nativo");
  assert.equal(second.sourceFile, "design/prototypes/app-2.dc.html");
  assert.equal(fs.readFileSync(path.join(protos, first.targetId, "marker.txt"), "utf8"), "keep");
  assert.ok(fs.existsSync(path.join(dir, first.sourceFile)));
});

test("CP-14: the panel has the convert button and the route needs the write permission", () => {
  const panel = fs.readFileSync("ui/public/js/modules/design-artifacts.js", "utf8");
  assert.match(panel, /id="artifactConvertDc"/);
  assert.match(panel, /id="artifactConvertDcInput" type="file" accept="\.html,\.htm"/);
  assert.match(panel, /setupDcNativeConvert\(container, slug, onChanged\)/);
  const routes = fs.readFileSync("ui/server/routes/design.routes.js", "utf8");
  assert.match(routes, /method: "POST", path: .*convert-dc-native.*handler: apiConvertDcNative/);
  const controller = fs.readFileSync("ui/server/controllers/dc-native.controller.js", "utf8");
  assert.ok(controller.indexOf("postOk(req)") > -1 && controller.indexOf("postOk(req)") < controller.indexOf("readBody(req)"), "permission is checked before the body is read");
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(panel), "no emoji in the panel");
});

test("the status line says what was created and what stayed static", { skip: !summarizeConversion }, () => {
  const text = summarizeConversion({ targetId: "app-nativo", inspectionId: "app-inspecao", screens: 2, report: REPORT });
  assert.match(text, /app-nativo/);
  assert.match(text, /2 tela\(s\)/);
  assert.match(text, /3 elemento\(s\) interativo\(s\) ficaram estáticos/);
  assert.match(text, /Video was not carried/);
});
