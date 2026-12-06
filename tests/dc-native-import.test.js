// @ts-check
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { markNavHandlers } = require("../ui/server/services/dc-native/dc-native-template-prep.js");
const { attrSelectorRules, ruleBody, extractBigUris, resolveAssetMarkers, assetRoot } = require("../ui/server/services/dc-native/dc-native-css.js");
const { extractScreenInPage } = require("../ui/server/services/dc-native/dc-native-page-extract.js");
const { buildNativePrototype } = require("../ui/server/services/dc-native/dc-native-build.service.js");
const { importDcAsNative } = require("../ui/server/services/dc-native/dc-native-import.service.js");

/** Runs the in-page extractor on a hand-made DOM; null when no browser is available. */
async function extractFromDom(bodyHtml, opts) {
  let browser;
  try { browser = (await require("../tools/atelier-pilot/lib/browser").launchBrowser()).browser; } catch { return null; }
  try {
    const page = await browser.newPage();
    await page.setContent(`<body>${bodyHtml}</body>`);
    return await page.evaluate(extractScreenInPage, opts);
  } finally {
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    try { browser.process()?.kill(); } catch { /* gone */ }
  }
}

const RUNTIME_DOM = `<div id="dc-root"><div class="sc-host" data-sc-name="Root">
  <header data-dc-tpl="3" style="border-radius: 12px; color: red" data-pid="dc-3-1"><span class="sc-interp">Topo</span>
    <button data-dc-tpl="4" data-dc-nav="estoque" style="cursor: pointer">Ir</button>
    <button data-dc-tpl="5" data-dc-nav="inexistente" style="cursor: pointer">Nada</button>
    <button data-dc-tpl="6" style="cursor: pointer">Estoque</button>
  </header>
  <video autoplay poster="data:image/png;base64,AAAA" style="width: 100%"><source src="x.mp4"></video>
  <script>window.x = 1</script>
</div></div>`;

test("CP-01: navigation click handlers are marked before rendering", () => {
  const { html, marked } = markNavHandlers(`<button onClick="{{ nav.estoque }}">a</button><a onClick={{ nav.home }}>b</a><i onClick="{{ other }}"></i>`);
  assert.equal(marked, 2);
  assert.match(html, /data-dc-nav="estoque" onClick="\{\{ nav\.estoque \}\}"/);
  assert.match(html, /data-dc-nav="home" onClick=\{\{ nav\.home \}\}/);
  assert.doesNotMatch(html, /data-dc-nav="other"/);
});

test("CP-02: inline style becomes a px-pid class rule without inline style", async (t) => {
  const out = await extractFromDom(RUNTIME_DOM, { screenIds: ["home", "estoque"] });
  if (!out) return t.skip("no browser available");
  assert.doesNotMatch(out.html, /\sstyle=/);
  const header = out.rules.find((r) => /border-radius/.test(r.style));
  assert.ok(header);
  assert.match(out.html, new RegExp(`class="px-${header.pid}"[^>]*data-pid="${header.pid}"|data-pid="${header.pid}"[^>]*class="px-${header.pid}"`));
});

test("CP-03: helmet attribute-selector rules are baked into the element rule", () => {
  const rules = attrSelectorRules(`body{margin:0}[style*="border-radius:12px"],[style*="border-radius: 12px"]{border-radius:14px !important}`);
  assert.equal(rules.length, 1);
  const body = ruleBody("border-radius: 12px; color: red;", rules);
  assert.match(body, /border-radius: 14px;/);
  assert.match(body, /color: red;/);
  assert.doesNotMatch(body, /12px/);
});

test("CP-04: navigation becomes goto for existing screens; unknown target is a warning", async (t) => {
  const out = await extractFromDom(RUNTIME_DOM, { screenIds: ["home", "estoque"] });
  if (!out) return t.skip("no browser available");
  assert.match(out.html, /data-action="goto:estoque"/);
  assert.ok(out.warnings.some((w) => /unknown screen 'inexistente'/.test(w)));
  assert.equal(out.navCount, 2);
  assert.equal(out.navByLabel, 1);
});

test("CP-05: DC runtime attributes, wrappers and scripts leave the screen", async (t) => {
  const out = await extractFromDom(RUNTIME_DOM, { screenIds: ["home"] });
  if (!out) return t.skip("no browser available");
  assert.doesNotMatch(out.html, /data-dc-|sc-host|sc-interp|data-sc-|<script|dc-3-1/);
  assert.match(out.html, /^<div class="dc-app" data-pid="p-1">/);
  assert.match(out.html, /Topo/);
});

test("CP-06: a big data URI becomes a proto.css variable", () => {
  const assets = new Map();
  const big = `data:image/jpeg;base64,${"A".repeat(20000)}`;
  const css = resolveAssetMarkers(extractBigUris(`.a { background-image: url("${big}"); }`, assets));
  assert.equal(css, ".a { background-image: var(--asset-1); }");
  assert.match(assetRoot(assets), /--asset-1: url\("data:image\/jpeg/);
  const small = "data:image/png;base64,AAAA";
  assert.equal(extractBigUris(`url(${small})`, new Map()), `url(${small})`);
});

test("CP-07: a video becomes a poster block and the report warns", async (t) => {
  const out = await extractFromDom(RUNTIME_DOM, { screenIds: ["home"] });
  if (!out) return t.skip("no browser available");
  assert.doesNotMatch(out.html, /<video|<source/);
  assert.match(out.html, /data-media="poster"/);
  assert.ok(out.rules.some((r) => /background-image: url\("data:image\/png/.test(r.style)));
  assert.ok(out.warnings.some((w) => /Video was not carried/.test(w)));
});

function sourceProject(dir, id = "src") {
  const proto = path.join(dir, "design", "prototypes", id);
  fs.mkdirSync(path.join(proto, "dc"), { recursive: true });
  fs.writeFileSync(path.join(proto, "proto.json"), JSON.stringify({ schema: 1, id, title: "Src", activeScreen: "home", screens: [{ id: "home", dcScreen: "home" }], metadata: { runtime: "dc" } }));
  fs.writeFileSync(path.join(proto, "dc", "manifest.json"), JSON.stringify({ screens: ["home"] }));
  return proto;
}
const FAKE_CAPTURE = async () => ({
  errors: [],
  screens: [{ id: "home", html: '<div class="dc-app" data-pid="p-1"><p class="px-p-2" data-pid="p-2">Oi</p></div>', rules: [{ pid: "p-2", style: "color: red;" }], warnings: [], interactions: [], headStyles: ["body{margin:0}"], headLinks: [], pidStart: 1, pidCount: 2, navCount: 0, navByLabel: 0 }],
});

test("CP-08: the importer writes a native prototype and leaves the source intact", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dcn-"));
  const src = sourceProject(dir);
  const before = fs.readFileSync(path.join(src, "proto.json"), "utf8");
  const res = await importDcAsNative({ projectDir: dir, repoRoot: dir, sourceId: "src", targetId: "dst" }, { capture: FAKE_CAPTURE });
  const out = path.join(dir, "design", "prototypes", "dst");
  for (const f of ["proto.json", "screens/home.html", "styles/proto.css", "head.html", "MAPA.md"]) assert.ok(fs.existsSync(path.join(out, f)), f);
  const meta = JSON.parse(fs.readFileSync(path.join(out, "proto.json"), "utf8"));
  assert.equal(meta.metadata.runtime, undefined);
  assert.equal(meta.screens[0].file, "screens/home.html");
  assert.match(fs.readFileSync(path.join(out, "styles/proto.css"), "utf8"), /\.px-p-2 \{ color: red; \}/);
  assert.equal(fs.readFileSync(path.join(src, "proto.json"), "utf8"), before);
  assert.equal(res.report.screens[0].id, "home");
});

test("CP-09: an existing target is refused without --force and nothing is written", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dcn-"));
  sourceProject(dir);
  const target = path.join(dir, "design", "prototypes", "dst");
  fs.mkdirSync(target, { recursive: true });
  await assert.rejects(importDcAsNative({ projectDir: dir, repoRoot: dir, sourceId: "src", targetId: "dst" }, { capture: FAKE_CAPTURE }), /already exists/);
  assert.deepEqual(fs.readdirSync(target), []);
  await assert.rejects(importDcAsNative({ projectDir: dir, repoRoot: dir, sourceId: "src", targetId: "../x" }, { capture: FAKE_CAPTURE }), /Invalid target id/);
});

test("build: pids stay unique across screens and the output has no DC leftovers", () => {
  const mk = (id, start) => ({ id, html: `<div class="dc-app" data-pid="p-${start}"></div>`, rules: [{ pid: `p-${start}`, style: "color: red" }], warnings: [], interactions: [], headStyles: ["a{color:red}"], headLinks: [], pidCount: 1, navCount: 0 });
  const { files } = buildNativePrototype({ sourceId: "s", targetId: "t", screens: [mk("a", 1), mk("b", 2)] });
  assert.match(files["styles/proto.css"], /\.px-p-1 /);
  assert.match(files["styles/proto.css"], /\.px-p-2 /);
  assert.equal(files["styles/proto.css"].split("a{color:red}").length, 2, "helmet CSS deduplicated");
});

test("rule body folds serialized all:unset longhands back into one declaration", () => {
  const longhands = Array.from({ length: 30 }, (_, i) => `prop-${i}: unset`).join("; ");
  const body = ruleBody(`${longhands}; color: red; padding: 4px`, []);
  assert.equal(body, "all: unset; color: red; padding: 4px;");
});

test("CP-06: the importer keeps image variables out of proto.css and inside head.html", () => {
  const big = `data:image/jpeg;base64,${"A".repeat(20000)}`;
  const screen = { id: "a", html: '<div data-pid="p-1"></div>', rules: [{ pid: "p-1", style: `background-image: url("${big}")` }], warnings: [], interactions: [], headStyles: [], headLinks: [], pidCount: 1, navCount: 0 };
  const { files, report } = buildNativePrototype({ sourceId: "s", targetId: "t", screens: [screen] });
  assert.ok(files["styles/proto.css"].includes(".px-p-1 { background-image: var(--asset-1); }"));
  assert.doesNotMatch(files["styles/proto.css"], /base64/);
  assert.ok(files["head.html"].includes('--asset-1: url("data:image/jpeg'));
  assert.equal(report.assets, 1);
});
