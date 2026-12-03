// @ts-check
// EP-30.05: agent tools for videos made from scenes, with the human approval of the script.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { executeAtelierTool, ATELIER_TOOL_DEFINITIONS } = require("../ui/server/services/atelier-tools.service");
const { createAtelierAgentLoop } = require("../ui/server/services/atelier-agent-loop.service");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { withHistory, undoHistory } = require("../ui/server/services/prototype-history.service");
const { approveScript, proposeScript, readScript, ScriptError } = require("../ui/server/services/video-script.service");
const { executeVideoTool } = require("../ui/server/services/video-scenes-tools.service");
const { buildVideoContext } = require("../ui/server/services/video-scenes-context.service");
const { TOOL_INSTRUCTION } = require("../ui/server/services/atelier-tool-instruction.service");
const { sampleScenes } = require("./helpers/video-scenes-sample");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());

let n = 0;
/** A fresh prototype per test, as the Atelier creates it. */
function newProto() {
  const id = `vid-${++n}`;
  initPrototype(fixture.dir, id, "Video");
  return { id, dir: path.join(fixture.dir, "design", "prototypes", id) };
}
const ctxOf = (/** @type {string} */ id) => ({ projectDir: fixture.dir, protoId: id, author: "agent" });
const run = (/** @type {string} */ name, /** @type {any} */ args, /** @type {string} */ id) => /** @type {any} */ (executeAtelierTool(name, args, ctxOf(id)));
const captionText = (/** @type {any} */ s) => s.blocks.find((/** @type {any} */ b) => b.type === "kinetic-caption")?.props.text;
const LINES = sampleScenes().scenes.map((/** @type {any} */ s) => ({ id: s.id, text: captionText(s) || s.id }));
const propose = (/** @type {string} */ id) => run("video_scenes_propose", { title: "Um video por dia", lines: LINES }, id);
const approve = (/** @type {string} */ id) => approveScript(fixture.dir, id, { by: "teste" });
const exists = (/** @type {string} */ dir, /** @type {string} */ rel) => fs.existsSync(path.join(dir, rel));

test("the three video tools are in the shared catalog and the tag instruction", async () => {
  const names = ATELIER_TOOL_DEFINITIONS.map((d) => d.name);
  for (const t of ["video_scenes_propose", "video_scenes_write", "video_scenes_patch"]) {
    assert.ok(names.includes(t), t);
    assert.match(TOOL_INSTRUCTION, new RegExp(t));
  }
  assert.ok(!names.some((x) => /approve/.test(x)), "there is no tool that approves: only a person approves");
});

test("CP-21: proposing a script writes nothing but the script and asks the person to approve", async () => {
  const { id, dir } = newProto();
  const out = await propose(id);
  assert.equal(out.ok, true);
  assert.equal(out.yieldsControl, true);
  assert.equal(out.result.type, "question");
  assert.deepEqual(out.result.options, ["Aprovo", "Quero ajustar"]);
  assert.ok(out.result.context.includes("1. abertura: um video por dia pra voce postar"));
  assert.equal(readScript(fixture.dir, id).state, "awaiting_approval");
  assert.equal(exists(dir, "data/video-scenes.json"), false);
  assert.equal(exists(dir, "screens/video.html"), false);
});

test("CP-22: writing scenes before approval is refused and says why, including after an unrelated reply", async () => {
  const { id, dir } = newProto();
  const none = await run("video_scenes_write", { doc: sampleScenes() }, id);
  assert.equal(none.ok, false);
  assert.match(none.error, /Ainda não há roteiro/);
  await propose(id);
  const waiting = await run("video_scenes_write", { doc: sampleScenes() }, id);
  assert.equal(waiting.ok, false);
  assert.match(waiting.error, /ainda não foi aprovado/);
  // A reply that is not an approval does not approve, even if it mentions the word.
  const loop = createAtelierAgentLoop({ projectDir: fixture.dir, protoId: id, modelTurn: async () => ({ text: "ok" }) });
  await loop.run("troca a cena 2 pra ficar mais curta, depois eu aprovo");
  assert.equal(readScript(fixture.dir, id).state, "awaiting_approval");
  assert.equal((await run("video_scenes_write", { doc: sampleScenes() }, id)).ok, false);
  assert.equal(exists(dir, "data/video-scenes.json"), false);
});

test("a plain 'aprovo' typed by the person approves the waiting script through the agent loop", async () => {
  const { id } = newProto();
  await propose(id);
  const seen = [];
  const loop = createAtelierAgentLoop({
    projectDir: fixture.dir, protoId: id,
    getContext: () => buildVideoContext(path.join(fixture.dir, "design", "prototypes", id)),
    modelTurn: async (/** @type {any[]} */ history) => { seen.push(history[history.length - 1].text); return { text: "vou gravar" }; },
  });
  await loop.run("Aprovo!");
  const script = readScript(fixture.dir, id);
  assert.equal(script.state, "approved");
  assert.equal(script.approvedBy, "chat");
  assert.match(seen[0], /APROVADO pela pessoa/, "the model sees the approval in its context");
  assert.equal((await run("video_scenes_write", { doc: sampleScenes() }, id)).ok, true);
});

test("CP-23: an invalid document returns the error with its path, writes nothing, and a corrected one is accepted", async () => {
  const { id, dir } = newProto();
  await propose(id);
  approve(id);
  const bad = sampleScenes();
  /** @type {any} */ (bad).scenes[0].blocks = [{ type: "confetti", props: {} }];
  const refused = await run("video_scenes_write", { doc: bad }, id);
  assert.equal(refused.ok, false);
  assert.match(refused.error, /nada foi gravado/);
  assert.match(refused.error, /scenes\[0\]\.blocks\[0\]\.type/);
  assert.equal(exists(dir, "data/video-scenes.json"), false);
  assert.equal((await run("video_scenes_write", { doc: sampleScenes() }, id)).ok, true);
});

test("CP-24: an approved script plus valid scenes are compiled into a screen and a timeline", async () => {
  const { id, dir } = newProto();
  await propose(id);
  approve(id);
  const out = await run("video_scenes_write", { doc: sampleScenes() }, id);
  assert.equal(out.ok, true, out.error);
  assert.equal(out.result.scenes, 6);
  assert.equal(out.result.duration, 26000);
  assert.ok(exists(dir, "screens/video.html") && exists(dir, "screens/video.motion.json") && exists(dir, "data/video-scenes.json"));
});

test("scenes must have the ids of the approved script, in the same order", async () => {
  const { id } = newProto();
  await propose(id);
  approve(id);
  const swapped = sampleScenes();
  /** @type {any} */ (swapped).scenes.reverse();
  const r1 = await run("video_scenes_write", { doc: swapped }, id);
  assert.equal(r1.ok, false);
  assert.match(r1.error, /exatamente os ids do roteiro aprovado/);
  const extra = sampleScenes();
  /** @type {any} */ (extra).scenes.push({ id: "extra", dur: 2000, background: "bg-a", blocks: [{ type: "chip", props: { title: "x" } }] });
  assert.equal((await run("video_scenes_write", { doc: extra }, id)).ok, false);
});

test("a new proposal drops the previous approval", async () => {
  const { id } = newProto();
  await propose(id);
  approve(id);
  assert.equal(readScript(fixture.dir, id).state, "approved");
  await run("video_scenes_propose", { title: "Outro", lines: [{ id: "a", text: "um" }] }, id);
  assert.equal(readScript(fixture.dir, id).state, "awaiting_approval");
  assert.equal((await run("video_scenes_write", { doc: sampleScenes() }, id)).ok, false);
});

test("CP-25: undo after a write goes back to the previous version of the video", async () => {
  const { id, dir } = newProto();
  await propose(id);
  approve(id);
  const src = () => fs.readFileSync(path.join(dir, "data", "video-scenes.json"), "utf8");
  withHistory(fixture.dir, id, { label: "video v1" }, () => executeVideoTool("video_scenes_write", { doc: sampleScenes() }, ctxOf(id)));
  const first = src();
  const second = withHistory(fixture.dir, id, { label: "video v2" }, () => executeVideoTool("video_scenes_patch", { scene: "abertura", changes: { dur: 4000 } }, ctxOf(id)));
  assert.equal(second.ok, true, second.error);
  assert.notEqual(src(), first);
  assert.equal(undoHistory(fixture.dir, id).ok, true);
  assert.equal(src(), first);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, "screens", "video.motion.json"), "utf8")).duration, 26000);
});

test("patching one scene changes only that scene and recompiles; bad patches are refused", async () => {
  const { id, dir } = newProto();
  assert.match((await run("video_scenes_patch", { scene: "abertura", changes: { dur: 4000 } }, id)).error, /Ainda não há vídeo gravado/);
  await propose(id);
  approve(id);
  await run("video_scenes_write", { doc: sampleScenes() }, id);
  const ok = await run("video_scenes_patch", { scene: "abertura", changes: { dur: 4000 } }, id);
  assert.equal(ok.ok, true);
  assert.equal(ok.result.duration, 27000);
  const doc = JSON.parse(fs.readFileSync(path.join(dir, "data", "video-scenes.json"), "utf8"));
  assert.equal(doc.scenes[0].dur, 4000);
  assert.equal(doc.scenes[1].dur, 5000);
  assert.match((await run("video_scenes_patch", { scene: "nao-existe", changes: { dur: 2000 } }, id)).error, /Ids: abertura/);
  assert.match((await run("video_scenes_patch", { scene: "abertura", changes: { id: "outro" } }, id)).error, /só estes campos/);
  assert.match((await run("video_scenes_patch", { scene: "abertura", changes: { dur: 99999 } }, id)).error, /scenes\[0\]\.dur/);
});

test("proposeScript checks title, ids and texts", async () => {
  const { id } = newProto();
  const bad = (/** @type {any} */ title, /** @type {any} */ lines, /** @type {string} */ code) =>
    assert.throws(() => proposeScript(fixture.dir, id, title, lines), (e) => e instanceof ScriptError && e.code === code);
  bad("", LINES, "title_invalid");
  bad("t", [], "lines_invalid");
  bad("t", [{ id: "a", text: "x" }, { id: "a", text: "y" }], "line_id_duplicate");
  bad("t", [{ id: "A B", text: "x" }], "line_id_invalid");
  bad("t", [{ id: "a", text: "<script>" }], "line_text_invalid");
  bad("t", Array.from({ length: 41 }, (_, i) => ({ id: `c${i}`, text: "x" })), "lines_invalid");
});

test("the approval is tied to the lines: editing the script file by hand blocks it", async () => {
  const { id, dir } = newProto();
  await propose(id);
  const file = path.join(dir, "data", "video-script.json");
  const doc = JSON.parse(fs.readFileSync(file, "utf8"));
  doc.lines[0].text = "outro texto";
  fs.writeFileSync(file, JSON.stringify(doc));
  assert.throws(() => approveScript(fixture.dir, id, { by: "x" }), (e) => e instanceof ScriptError && e.code === "script_changed");
});

test("the context summarises script state and scenes, and is empty for a plain prototype", async () => {
  const plain = newProto();
  assert.equal(buildVideoContext(plain.dir), "");
  const { id, dir } = newProto();
  await propose(id);
  assert.match(buildVideoContext(dir), /AGUARDANDO aprovação da pessoa \(não grave cenas\)/);
  approve(id);
  await run("video_scenes_write", { doc: sampleScenes() }, id);
  const ctx = buildVideoContext(dir);
  assert.match(ctx, /APROVADO pela pessoa/);
  assert.match(ctx, /Vídeo gravado: 6 cenas, 26 s, formato 9:16/);
  assert.match(ctx, /- abertura \(3000 ms, bg-a\): kinetic-caption\("um video por dia pra voce postar"\)/);
  assert.ok(ctx.split("\n").length < 20);
});

test("approval binds the spoken caption: write with different text is refused, whitespace-only differences pass", async () => {
  const { id } = newProto();
  await propose(id);
  approve(id);
  const other = sampleScenes();
  /** @type {any} */ (other.scenes[0]).blocks[0].props.text = "outro texto";
  const bad = await run("video_scenes_write", { doc: other }, id);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /abertura/);
  assert.match(bad.error, /Aprovado: "um video por dia pra voce postar". Tentado: "outro texto"/);
  const spaced = sampleScenes();
  /** @type {any} */ (spaced.scenes[0]).blocks[0].props.text = "  um video  por dia\n pra voce postar ";
  assert.equal((await run("video_scenes_write", { doc: spaced }, id)).ok, true);
});

test("patch cannot change the spoken caption, but dur still works", async () => {
  const { id } = newProto();
  await propose(id);
  approve(id);
  assert.equal((await run("video_scenes_write", { doc: sampleScenes() }, id)).ok, true);
  const before = fs.readFileSync(path.join(fixture.dir, "design", "prototypes", id, "data/video-scenes.json"), "utf8");
  const blocks = [{ type: "kinetic-caption", props: { text: "texto novo", accentWords: [] } }];
  const bad = await run("video_scenes_patch", { scene: "abertura", changes: { blocks } }, id);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /abertura/);
  assert.equal(fs.readFileSync(path.join(fixture.dir, "design", "prototypes", id, "data/video-scenes.json"), "utf8"), before);
  assert.equal((await run("video_scenes_patch", { scene: "abertura", changes: { dur: 4000 } }, id)).ok, true);
});
