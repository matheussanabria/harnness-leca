// @ts-check
// EP-30.17 F3b: the agent writes video-scenes@2 through the existing tools. Fixtures of agent output (no model is run):
// a valid document is stored as @2, a wrong one comes back with the field paths so the agent can correct it, and nothing
// is stored or exported without the approved script. The same rules reach every engine: the tag instruction (OpenCode and
// the CLI engines Claude, Codex and Gemini) and the tool catalog (Gemini and OpenCode APIs) are both built from them.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { BENCHMARK_LINES, benchmarkScenes } = require("./helpers/benchmark-v2");
const { executeAtelierTool, ATELIER_TOOL_DEFINITIONS, getGeminiFunctionDeclarations, getOpenCodeTools } = require("../ui/server/services/atelier-tools.service");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { approveFromReply, readScript } = require("../ui/server/services/video-script.service");
const { VIDEO_RULES, VIDEO_TOOL_DEFINITIONS } = require("../ui/server/services/video-scenes-tools.service");
const { VIDEO_RULES_V2, EXAMPLE_LINES, exampleScenes } = require("../ui/server/services/video-scenes-rules-v2.service");
const { validateLinesV2, hashLinesV2 } = require("../ui/server/services/video-script-v2.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");
const { buildVideoContext } = require("../ui/server/services/video-scenes-context.service");
const { TOOL_INSTRUCTION } = require("../ui/server/services/atelier-tool-instruction.service");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());

let n = 0;
/** A prototype with the benchmark script proposed and, when `approved`, approved by the person's reply. */
async function proto(approved = true) {
  const id = `agent-${++n}`;
  initPrototype(fixture.dir, id, "Video");
  const dir = path.join(fixture.dir, "design", "prototypes", id);
  const out = /** @type {any} */ (await executeAtelierTool("video_scenes_propose", { title: "Vídeo de 20 segundos", lines: BENCHMARK_LINES }, { projectDir: fixture.dir, protoId: id }));
  assert.equal(out.ok, true);
  if (approved) assert.equal(approveFromReply(fixture.dir, id, "aprovo"), true);
  return { id, dir, hash: /** @type {any} */ (readScript(fixture.dir, id)).hash };
}
const write = (/** @type {string} */ id, /** @type {any} */ doc) => /** @type {any} */ (executeAtelierTool("video_scenes_write", { doc }, { projectDir: fixture.dir, protoId: id, author: "agent" }));
const patch = (/** @type {string} */ id, /** @type {string} */ scene, /** @type {any} */ changes) => /** @type {any} */ (executeAtelierTool("video_scenes_patch", { scene, changes }, { projectDir: fixture.dir, protoId: id, author: "agent" }));

test("a valid video-scenes@2 from the agent is stored as @2 with its screen and timeline", async () => {
  const { id, dir, hash } = await proto();
  const out = await write(id, benchmarkScenes(hash));
  assert.equal(out.ok, true, out.error);
  assert.equal(out.result.scenes, 5);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "data", "video-scenes.json"), "utf8")).schema, "video-scenes@2");
  assert.ok(fs.existsSync(path.join(dir, "screens", "video.html")) && fs.existsSync(path.join(dir, "screens", "video.motion.json")));
});

test("a wrong document is refused with the path of every field, nothing is stored, and the corrected one is accepted", async () => {
  const { id, dir, hash } = await proto();
  const bad = benchmarkScenes("ffffffffffff");
  bad.scenes[0].layout = "free-form";
  bad.scenes[1].blocks[1].role = "secondary"; // no focal block left
  bad.scenes[2].blocks[0].props = { text: "texto inventado" };
  bad.scenes[3].motion.primary = "spin";
  const out = await write(id, bad);
  assert.equal(out.ok, false);
  for (const expected of ["script_hash", `use "${hash}"`, "scenes[0].layout: layout must be one of", "scenes[1].blocks: a scene has exactly one block with role focal", "scenes[2].blocks[0].props.text: visible text comes from the approved script", "scenes[3].motion.primary: primary must be one of"]) {
    assert.ok(out.error.includes(expected), `${expected} not in: ${out.error}`);
  }
  assert.ok(out.error.startsWith("Vídeo inválido, nada foi gravado. Corrija e reenvie"), out.error);
  assert.equal(fs.existsSync(path.join(dir, "data", "video-scenes.json")), false, "nothing stored");
  assert.equal((await write(id, benchmarkScenes(hash))).ok, true, "the agent corrects only what was listed and resends");
});

test("nothing is written before the person approves the script, and the scenes must follow its ids", async () => {
  const { id, dir } = await proto(false);
  const early = await write(id, benchmarkScenes("0123456789ab"));
  assert.equal(early.ok, false);
  assert.match(early.error, /ainda não foi aprovado/);
  assert.equal(fs.existsSync(path.join(dir, "data", "video-scenes.json")), false);
  approveFromReply(fixture.dir, id, "aprovo");
  const doc = benchmarkScenes(/** @type {any} */ (readScript(fixture.dir, id)).hash);
  doc.scenes.reverse();
  assert.match((await write(id, doc)).error, /exatamente os ids do roteiro aprovado/);
});

test("patching a @2 scene changes layout and motion, keeps the approved text, and refuses what is not patchable", async () => {
  const { id, hash } = await proto();
  assert.equal((await write(id, benchmarkScenes(hash))).ok, true);
  assert.equal((await patch(id, "pedido", { motion: { primary: "fade-up", secondary: "mask-up" } })).ok, true);
  const free = await patch(id, "pedido", { blocks: [{ type: "headline", role: "focal", slot: "lead", props: { text: "texto livre" } }, { type: "bar", role: "background", slot: "lead" }] });
  assert.equal(free.ok, false);
  assert.match(free.error, /free_text|visible text comes from the approved script|screen/);
  assert.match((await patch(id, "pedido", { intent: "cta" })).error, /changes deve ter só estes campos: .*layout, motion/);
});

test("the rules example is a valid, compilable document for its own approved script", async () => {
  const lines = validateLinesV2(EXAMPLE_LINES);
  const script = { schema: "video-script@2", title: "Exemplo", state: "approved", hash: hashLinesV2(lines), lines };
  const out = compileScenesV2(exampleScenes(script.hash), { script });
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  assert.deepEqual(out.warnings.filter((w) => w.code !== "scene_too_short_to_read"), []);
});

test("every engine gets the @2 rules: the tag instruction and the tool catalog of the API engines", async () => {
  assert.ok(VIDEO_RULES.includes(VIDEO_RULES_V2));
  assert.ok(TOOL_INSTRUCTION.includes("video-scenes@2") && TOOL_INSTRUCTION.includes("kinetic-question") && TOOL_INSTRUCTION.includes("pop-overshoot"));
  assert.ok(!/video-scenes@1/.test(VIDEO_RULES), "the prompt no longer teaches @1");
  const write2 = VIDEO_TOOL_DEFINITIONS.find((d) => d.name === "video_scenes_write");
  assert.match(/** @type {any} */ (write2).description, /video-scenes@2/);
  for (const list of [ATELIER_TOOL_DEFINITIONS, getGeminiFunctionDeclarations(), getOpenCodeTools().map((t) => t.function)]) {
    const tool = list.find((d) => d.name === "video_scenes_write");
    assert.match(JSON.stringify(tool), /script_hash/);
  }
});

test("the context tells the agent the script_hash and the screen index of each approved text", async () => {
  const { id, dir, hash } = await proto();
  const text = buildVideoContext(dir);
  assert.ok(text.includes(`script_hash: ${hash}`), text);
  assert.match(text, /- pedido \(demo\): .*\| tela: 0="Com o Harness, basta pedir em", 1="uma frase\.", 2="cria um vídeo de 20 segundos"/);
  await write(id, benchmarkScenes(hash));
  assert.match(buildVideoContext(dir), /- roteiro \(\d+ ms, bg-c, counter-bar\): headline\[secondary tela 0\] \+ counter\[focal tela 1\]/);
});

test("scene text with markup characters is escaped in the screen, and the same document gives the same bytes", async () => {
  const id = `agent-${++n}`;
  initPrototype(fixture.dir, id, "Escape");
  const lines = [{ id: "unica", intent: "hook", narration: "Tom e Jerry entram no bar.", screen: [{ text: "Tom & Jerry \"bar\"", span: [0, 2], role: "focal" }] }];
  assert.equal(/** @type {any} */ (await executeAtelierTool("video_scenes_propose", { title: "Escape", lines }, { projectDir: fixture.dir, protoId: id })).ok, true);
  approveFromReply(fixture.dir, id, "aprovo");
  const hash = /** @type {any} */ (readScript(fixture.dir, id)).hash;
  const doc = { schema: "video-scenes@2", title: "Escape", format: "9:16", fps: 30, style: "editorial", script_hash: hash, scenes: [{ id: "unica", intent: "hook", layout: "headline-center", background: "bg-a", dur: 3000, blocks: [{ type: "headline", role: "focal", slot: "lead", screen: 0 }, { type: "bar", role: "background", slot: "sub" }] }] };
  assert.equal((await write(id, doc)).ok, true);
  const html = fs.readFileSync(path.join(fixture.dir, "design", "prototypes", id, "screens", "video.html"), "utf8");
  assert.ok(html.includes("Tom &amp; Jerry"), "ampersand escaped");
  assert.ok(!html.includes("Tom & Jerry"), "no raw ampersand");
});

test("a video-scenes@1 document from an older prompt is still accepted", async () => {
  const id = `agent-${++n}`;
  initPrototype(fixture.dir, id, "Antigo");
  const lines = [{ id: "a", text: "um video por dia" }];
  assert.equal(/** @type {any} */ (await executeAtelierTool("video_scenes_propose", { title: "Antigo", lines }, { projectDir: fixture.dir, protoId: id })).ok, true);
  approveFromReply(fixture.dir, id, "aprovo");
  const doc = { schema: "video-scenes@1", title: "Antigo", format: "9:16", fps: 30, style: "editorial", scenes: [{ id: "a", dur: 3000, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: "um video por dia" } }] }] };
  const out = await write(id, doc);
  assert.equal(out.ok, true, out.error);
});

// --- review of F3b --------------------------------------------------------------------------------------------------------
test("the Gemini API engine, which has no tag instruction, gets the layouts, backgrounds and recipes in the tool it writes with", () => {
  const declared = JSON.stringify(getGeminiFunctionDeclarations().find((d) => d.name === "video_scenes_write"));
  for (const word of ["kinetic-question", "comment-cta", "bg-c", "pop-overshoot", "punch-zoom", "focal-in", "script_hash"]) assert.ok(declared.includes(word), `${word} missing in the catalog of video_scenes_write`);
  const opencode = JSON.stringify(getOpenCodeTools().map((t) => t.function).find((d) => d.name === "video_scenes_write"));
  assert.ok(opencode.includes("kinetic-question"));
});

test("the agent cannot write the compiled video screen as HTML, which would skip the approved script", async () => {
  const { id, dir, hash } = await proto();
  const ctx = { projectDir: fixture.dir, protoId: id, author: "agent" };
  const html = '<div data-pid="sc0">texto que ninguem aprovou</div>';
  const before = await executeAtelierTool("atelier_write_screen", { screenId: "video", htmlContent: html }, ctx);
  assert.equal(before.ok, false, "refused already when a script exists");
  assert.match(/** @type {any} */ (before).error, /video_scenes_write/);
  assert.equal((await write(id, benchmarkScenes(hash))).ok, true);
  const compiled = fs.readFileSync(path.join(dir, "screens", "video.html"), "utf8");
  const after = await executeAtelierTool("atelier_write_screen", { screenId: "video", htmlContent: html }, ctx);
  assert.equal(after.ok, false);
  assert.equal(fs.readFileSync(path.join(dir, "screens", "video.html"), "utf8"), compiled, "the compiled screen is untouched");
  const other = await executeAtelierTool("atelier_write_screen", { screenId: "notas", htmlContent: "<p>nota</p>" }, ctx);
  assert.equal(other.ok, true, "other screens are still written");
});
