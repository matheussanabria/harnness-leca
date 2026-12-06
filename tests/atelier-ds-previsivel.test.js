"use strict";
// EP-15.06: Design System as guide, sensor and preview fallback for the Atelier.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { executeAtelierTool } = require("../ui/server/services/atelier-tools.service");
const { buildProtoContext } = require("../ui/server/services/atelier-proto-context.service");
const { renderSandboxScreen } = require("../ui/server/services/prototype-sandbox-renderer.service");

/** Root with a global DS and one project "p" holding prototype "a". `manifest` is the proto.json content. */
function setup(manifest = { id: "a", screens: [{ id: "home", file: "screens/home.html" }] }, profile = null) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ds-prev-"));
  const ds = path.join(root, "global", "design", "ds");
  fs.mkdirSync(path.join(ds, "components", "form"), { recursive: true });
  fs.writeFileSync(path.join(ds, "tokens.css"), ":root{--primary-interactive:#0052cc}");
  fs.writeFileSync(path.join(ds, "components.css"), ".field{display:grid}.btn{height:44px}");
  fs.writeFileSync(path.join(ds, "ds-index.md"), "# Design System index\nUse .field and .btn");
  fs.writeFileSync(path.join(ds, "components", "form", "form.html"), '<label class="field">Marca <select></select></label>');
  const projectDir = path.join(root, "projects", "p");
  const protoDir = path.join(projectDir, "design", "prototypes", "a");
  fs.mkdirSync(path.join(protoDir, "screens"), { recursive: true });
  fs.writeFileSync(path.join(protoDir, "proto.json"), JSON.stringify(manifest));
  if (profile) fs.writeFileSync(path.join(projectDir, "design", "profile.json"), JSON.stringify(profile));
  return { root, projectDir, protoDir, ctx: { projectDir, protoId: "a" } };
}
const write = (s, html) => executeAtelierTool("atelier_write_screen", { screenId: "movs", htmlContent: html }, s.ctx);
const GOOD = '<main><label class="field">Produto <select name="p"></select></label><button class="btn btn--primary">Salvar</button></main>';
const ON = { id: "a", screens: [], metadata: { dsComponents: true } };

test("CP-01: preview of a project without DS loads the global tokens and components", () => {
  const s = setup(ON);
  fs.writeFileSync(path.join(s.protoDir, "screens", "home.html"), GOOD);
  const r = renderSandboxScreen(s.projectDir, s.root, "a", "home");
  assert.equal(r.ok, true);
  assert.match(r.html, /--primary-interactive:#0052cc/);
  assert.match(r.html, /id="dsComponentsStyle"[^>]*>[^<]*\.btn\{height:44px\}/);
});

test("CP-02: agent context carries the DS guide and the identity rule even when the prototype is empty", () => {
  const s = setup({ id: "a", screens: [] });
  const text = buildProtoContext({ projectDir: s.projectDir, protoId: "a" });
  assert.match(text, /Design System \(OBRIGATORIO\)/);
  assert.match(text, /tokens de marca/);
  assert.match(text, /<label class="field">/);
});

test("CP-03: a select or input without a DS class is refused with the fix", async () => {
  const s = setup(ON);
  const r = await write(s, '<main><select name="p"></select><input type="text"></main>');
  assert.equal(r.ok, false);
  assert.match(r.error, /label class="field"/);
  assert.match(r.error, /select, input/);
  assert.equal(fs.existsSync(path.join(s.protoDir, "screens", "movs.html")), false);
});

test("CP-04: a hardcoded colour in inline style is refused and asks for var(--token)", async () => {
  const s = setup(ON);
  const r = await write(s, `${GOOD}<p style="color:#123456">x</p>`);
  assert.equal(r.ok, false);
  assert.match(r.error, /var\(--token\)/);
});

test("CP-05: a form inside the pattern is accepted and the first write flags a new prototype", async () => {
  const s = setup({ id: "a", screens: [] });
  const r = await write(s, GOOD);
  assert.equal(r.ok, true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.protoDir, "proto.json"), "utf8")).metadata.dsComponents, true);
  const again = await write(s, '<main><input name="x"></main>');
  assert.equal(again.ok, false);
});

test("CP-06: hex outside :root is refused in patch_styles, inside :root (brand identity) is accepted", async () => {
  const s = setup(ON);
  const bad = await executeAtelierTool("atelier_patch_styles", { cssRules: ".a{color:#abc;font-family:Arial}" }, s.ctx);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /:root/);
  const ok = await executeAtelierTool("atelier_patch_styles", { cssRules: ":root{--primary-interactive:#1d6b4f}.a{color:var(--primary-interactive)}" }, s.ctx);
  assert.equal(ok.ok, true);
});

test("CP-07: an existing prototype without the flag, or with dsGuard false, is not changed", async () => {
  const old = setup({ id: "a", screens: [{ id: "home", file: "screens/home.html" }] });
  fs.writeFileSync(path.join(old.protoDir, "screens", "home.html"), "<main></main>");
  assert.equal((await write(old, "<main><select></select></main>")).ok, true);
  assert.doesNotMatch(buildProtoContext({ projectDir: old.projectDir, protoId: "a" }), /OBRIGATORIO/);
  const off = setup(ON, { atelier: { dsGuard: false } });
  assert.equal((await write(off, "<main><select></select></main>")).ok, true);
});

// EP-15.07: layout sensor on atelier_complete.
const complete = (s, layoutDeps) => executeAtelierTool("atelier_complete", { summary: "ok" }, { ...s.ctx, layoutDeps });
const OVERFLOW = [{ screen: "movs", width: 1280, offenders: ["input.field (borda direita em 1500px)"] }];

test("CP-09: completion is refused once when the layout overflows, then goes through", async () => {
  const s = setup(ON);
  const layoutCheck = async () => OVERFLOW;
  const first = await complete(s, { layoutCheck });
  assert.equal(first.ok, false);
  assert.match(first.error, /movs.*1280px/);
  assert.match(first.error, /minmax\(0,1fr\)/);
  assert.equal((await complete(s, { layoutCheck })).ok, true);
});

test("CP-10: a clean layout, an existing prototype and a missing browser never block completion", async () => {
  const clean = setup(ON);
  assert.equal((await complete(clean, { layoutCheck: async () => [] })).ok, true);
  const old = setup({ id: "a", screens: [] });
  assert.equal((await complete(old, { layoutCheck: async () => OVERFLOW })).ok, true);
  const noBrowser = setup(ON);
  const prev = process.env.HARNESS_CHROME_PATH;
  process.env.HARNESS_CHROME_PATH = path.join(noBrowser.root, "no-chrome.exe");
  try { assert.equal(typeof (await complete(noBrowser)).ok, "boolean"); } finally { prev === undefined ? delete process.env.HARNESS_CHROME_PATH : (process.env.HARNESS_CHROME_PATH = prev); }
});

test("CP-11: a real browser finds content past the right edge", async (t) => {
  const { launchBrowser } = require("../tools/atelier-pilot/lib/browser");
  try { (await launchBrowser()).browser.close(); } catch { return t.skip("no browser available"); }
  const { checkLayout } = require("../ui/server/services/atelier-layout-sensor.service");
  const s = setup(ON);
  fs.writeFileSync(path.join(s.protoDir, "screens", "movs.html"), '<main><div style="width:2400px;height:40px">largo</div></main>');
  const found = await checkLayout({ projectDir: s.projectDir, protoDir: s.protoDir, protoId: "a" });
  assert.ok(found.some((f) => f.screen === "movs" && f.width === 1280));
});
