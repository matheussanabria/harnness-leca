// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { convertSiteUpload, safeRelative, idFromFolder } = require("../ui/server/services/site-native/site-native-upload.service.js");
const { resolveInside } = require("../ui/server/services/site-native/site-native-static-server.js");
const { inlineLocalUrls } = require("../ui/server/services/site-native/site-native-localize.js");
const { importSiteAsNative } = require("../ui/server/services/site-native/site-native-import.service.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "snt-"));
const b64 = (text) => Buffer.from(text).toString("base64");
const file = (p, text) => ({ path: p, data: b64(text) });

test("CP-16: folder paths drop the folder name and refuse traversal and hidden files", () => {
  assert.equal(safeRelative("Site/css/app.css"), "css/app.css");
  assert.equal(safeRelative("Site/index.html"), "index.html");
  assert.equal(safeRelative("Site/../x.html"), null);
  assert.equal(safeRelative("Site/.git/config"), null);
  assert.equal(safeRelative("index.html"), null);
  assert.equal(idFromFolder("Vale do Aroma · Gestão e catálogo"), "vale-do-aroma-gestao-e-catalogo");
});

test("CP-16: the static server never serves a file outside the folder", () => {
  const root = tmp();
  fs.writeFileSync(path.join(root, "index.html"), "x");
  assert.ok(resolveInside(root, "/"));
  assert.equal(resolveInside(root, "/../secret.txt"), null);
  assert.equal(resolveInside(root, "/%2e%2e/secret.txt"), null);
});

test("CP-17: urls into the site folder become data URIs, external urls stay", () => {
  const root = tmp();
  fs.mkdirSync(path.join(root, "fotos"));
  fs.writeFileSync(path.join(root, "fotos", "a.png"), Buffer.from([1, 2, 3]));
  const site = { origin: "http://127.0.0.1:1", root: path.resolve(root) };
  const warnings = [];
  const out = inlineLocalUrls('a{background:url(../fotos/a.png)} b{background:url("https://x.test/y.png")} c{background:url(../fotos/none.png)}', "http://127.0.0.1:1/css/app.css", site, warnings);
  assert.match(out, /url\("data:image\/png;base64,AQID"\)/);
  assert.match(out, /https:\/\/x\.test\/y\.png/);
  assert.equal(warnings.length, 1);
});

test("CP-18: an uploaded folder is converted from a temp copy that is removed afterwards", async () => {
  const dir = tmp();
  let seen = "";
  const out = await convertSiteUpload(
    { projectDir: dir, folder: "Minha Loja", files: [file("Minha Loja/index.html", "<html></html>"), file("Minha Loja/css/a.css", "a{}"), file("Minha Loja/virus.exe", "x")] },
    { toNative: async (input) => { seen = input.siteDir; assert.ok(fs.existsSync(path.join(seen, "css", "a.css"))); assert.ok(!fs.existsSync(path.join(seen, "virus.exe"))); return { report: { screens: [{ id: "inicio" }], warnings: [] } }; } },
  );
  assert.equal(out.targetId, "minha-loja-nativo");
  assert.equal(out.screens, 1);
  assert.match(out.report.warnings.join(" "), /1 arquivo/);
  assert.ok(!fs.existsSync(seen), "temp folder removed");
});

test("CP-19: a folder without index.html at the root is refused (415) and nothing is written", async () => {
  const dir = tmp();
  await assert.rejects(convertSiteUpload({ projectDir: dir, folder: "x", files: [file("x/sub/index.html", "<html></html>")] }, { toNative: async () => { throw new Error("must not run"); } }), (e) => e.status === 415);
  assert.ok(!fs.existsSync(path.join(dir, "design", "prototypes", "x-nativo")));
});

test("CP-20: real conversion of a small hash-routed site finds its screens and links them", async () => {
  const site = tmp();
  fs.mkdirSync(path.join(site, "css"));
  fs.writeFileSync(path.join(site, "css", "a.css"), "body{font-family:sans-serif} .nav button{padding:4px}");
  fs.writeFileSync(path.join(site, "index.html"), '<!DOCTYPE html><html><head><link rel="stylesheet" href="css/a.css"></head><body><div class="nav"><button data-h="um">Um</button><button data-h="dois">Dois</button></div><main id="app"></main><script>' +
    'const t={um:"<h1>Tela um</h1>",dois:"<h1>Tela dois</h1><p>mais</p>"};function go(r){location.hash=r;document.getElementById("app").innerHTML=t[r]||"<h1>Início</h1>"}' +
    'document.querySelectorAll("[data-h]").forEach(b=>b.onclick=()=>go(b.dataset.h));go((location.hash||"").slice(1))</script></body></html>');
  const project = tmp();
  const out = await importSiteAsNative({ projectDir: project, siteDir: site, targetId: "mini-nativo" });
  assert.deepEqual(out.report.screens.map((s) => s.id).sort(), ["dois", "inicio", "um"]);
  const home = fs.readFileSync(path.join(project, "design", "prototypes", "mini-nativo", "screens", "inicio.html"), "utf8");
  assert.match(home, /data-action="goto:um"/);
  assert.match(home, /data-action="goto:dois"/);
  assert.doesNotMatch(home, /<script/);
  const proto = JSON.parse(fs.readFileSync(path.join(project, "design", "prototypes", "mini-nativo", "proto.json"), "utf8"));
  assert.equal(proto.metadata.engine, "site-native-import");
  assert.match(fs.readFileSync(path.join(project, "design", "prototypes", "mini-nativo", "styles", "proto.css"), "utf8"), /font-family:sans-serif/);
});
