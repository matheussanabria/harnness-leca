// atelier_patch_screen and the truncation guard: a whole-screen rewrite never drops what the agent could not see.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { applyScreenPatch, truncationGuard, MAX_FOCUSED_SCREEN_CHARS } = require("../ui/server/services/atelier-screen-patch.service");
const { executeAtelierTool, ATELIER_TOOL_DEFINITIONS } = require("../ui/server/services/atelier-tools.service");
const { parseToolTags } = require("../ui/server/services/atelier-tool-tags.service");
const { buildProtoContext } = require("../ui/server/services/atelier-proto-context.service");

function proto(screens) {
  const projectDir = fs.mkdtempSync(path.join(os.tmpdir(), "patch-"));
  const protoDir = path.join(projectDir, "design", "prototypes", "p1");
  fs.mkdirSync(path.join(protoDir, "screens"), { recursive: true });
  fs.writeFileSync(path.join(protoDir, "proto.json"), JSON.stringify({ schema: 1, id: "p1", version: 1, screens: Object.keys(screens).map((id) => ({ id, title: id, file: `screens/${id}.html` })) }));
  for (const [id, html] of Object.entries(screens)) fs.writeFileSync(path.join(protoDir, "screens", `${id}.html`), html);
  return { ctx: { projectDir, protoId: "p1" }, file: (id) => path.join(protoDir, "screens", `${id}.html`) };
}
const run = (p, tool, args) => executeAtelierTool(tool, args, p.ctx);

test("CP-01 a unique excerpt is replaced and the rest of the screen is untouched", async () => {
  const p = proto({ home: "<div><h1>Antigo</h1><p>fica</p></div>" });
  const r = await run(p, "atelier_patch_screen", { screenId: "home", edits: [{ find: "<h1>Antigo</h1>", replace: "<h1>Novo</h1>" }] });
  assert.equal(r.ok, true);
  const html = fs.readFileSync(p.file("home"), "utf8");
  assert.match(html, /Novo/);
  assert.match(html, /fica/);
  assert.doesNotMatch(html, /Antigo/);
});

test("CP-02 an excerpt found 0 or 2 times is refused and nothing is written", async () => {
  const p = proto({ home: "<p>a</p><p>a</p>" });
  const before = fs.readFileSync(p.file("home"), "utf8");
  const dup = await run(p, "atelier_patch_screen", { screenId: "home", edits: [{ find: "<p>a</p>", replace: "<p>b</p>" }] });
  assert.match(dup.error, /2 vez/);
  const none = await run(p, "atelier_patch_screen", { screenId: "home", edits: [{ find: "<p>zzz</p>", replace: "x" }] });
  assert.match(none.error, /0 vez/);
  assert.equal(fs.readFileSync(p.file("home"), "utf8"), before);
});

test("CP-03 append adds a script at the end; a script with a syntax error is refused", async () => {
  const p = proto({ home: "<div>x</div>" });
  assert.equal((await run(p, "atelier_patch_screen", { screenId: "home", append: "<script>var a = 1;</script>" })).ok, true);
  assert.match(fs.readFileSync(p.file("home"), "utf8"), /var a = 1;<\/script>\s*$/);
  const bad = await run(p, "atelier_patch_screen", { screenId: "home", append: "<script>var b = 'x</script>" });
  assert.match(bad.error, /sintaxe/);
});

test("CP-04 a problem the screen already had does not block an unrelated patch", async () => {
  const p = proto({ home: "<div>x</div><script>var q = 'aberto</script>" });
  assert.equal((await run(p, "atelier_patch_screen", { screenId: "home", edits: [{ find: "<div>x</div>", replace: "<div>y</div>" }] })).ok, true);
});

test("CP-05 a missing screen is refused and the tool is in the catalog", async () => {
  const p = proto({ home: "<div></div>" });
  assert.match((await run(p, "atelier_patch_screen", { screenId: "nada", append: "<p></p>" })).error, /não existe/);
  assert.ok(ATELIER_TOOL_DEFINITIONS.some((t) => t.name === "atelier_patch_screen"));
});

test("CP-06 rewriting a screen past the context limit with much less content is refused", async () => {
  const big = `<div>${"<p>linha</p>".repeat(6000)}</div>`;
  assert.ok(big.length > MAX_FOCUSED_SCREEN_CHARS);
  const p = proto({ historico: big });
  const r = await run(p, "atelier_write_screen", { screenId: "historico", htmlContent: "<div>so o comeco</div>" });
  assert.equal(r.ok, false);
  assert.match(r.error, /atelier_patch_screen/);
  assert.equal(fs.readFileSync(p.file("historico"), "utf8"), big);
  assert.equal(truncationGuard(big, big), null);
  assert.equal(truncationGuard("<p>pequena</p>", "<p>x</p>"), null);
  assert.equal((await run(p, "atelier_write_screen", { screenId: "historico", htmlContent: big.replace("linha", "outra") })).ok, true);
});

test("CP-07 the tag parser reads FIND/REPLACE blocks and append mode", () => {
  const find = parseToolTags('<tool name="atelier_patch_screen" screenId="home"><<<<<<< FIND\n<h1>A</h1>\n=======\n<h1>B</h1>\n>>>>>>> REPLACE\n<<<<<<< FIND\nx\n=======\ny\n>>>>>>> REPLACE</tool>');
  assert.deepEqual(find.toolCalls[0].args, { screenId: "home", edits: [{ find: "<h1>A</h1>", replace: "<h1>B</h1>" }, { find: "x", replace: "y" }] });
  const app = parseToolTags('<tool name="atelier_patch_screen" screenId="home" mode="append"><script>f()</script></tool>');
  assert.deepEqual(app.toolCalls[0].args, { screenId: "home", append: "<script>f()</script>" });
});

test("CP-08 the context marks a cut screen and points to the patch tool", () => {
  const p = proto({ historico: `<div>${"<p>linha</p>".repeat(6000)}</div>`, curta: "<div>ok</div>" });
  const ctx = buildProtoContext({ ...p.ctx, prompt: 'arquivo="screens/historico.html"' });
  assert.match(ctx, /CORTADA aqui[^\n]*atelier_patch_screen/);
  assert.match(ctx, /mudança pontual[^\n]*atelier_patch_screen/);
  assert.equal(applyScreenPatch("<p>a</p>", { edits: [] }).ok, false);
});
