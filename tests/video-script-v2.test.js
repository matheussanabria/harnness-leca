// @ts-check
// EP-30.16: video-script@2 (narration, screen texts with span, intent), the hash, the @1 reader and the approval binding.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { sampleScenes } = require("./helpers/video-scenes-sample");
const { initPrototype } = require("../ui/server/services/prototype-storage.service");
const { proposeScript, approveScript, approveFromReply, readScript, readScriptV2, approvalProblem, hashLines, ScriptError } = require("../ui/server/services/video-script.service");
const { hashLinesV2, validateLinesV2, toV2, INTENTS } = require("../ui/server/services/video-script-v2.service");
const { executeVideoTool, VIDEO_RULES } = require("../ui/server/services/video-scenes-tools.service");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());
let n = 0;
const newProto = () => { const id = `v2-${++n}`; initPrototype(fixture.dir, id, "Video"); return id; };
const scriptPath = (/** @type {string} */ id) => path.join(fixture.dir, "design", "prototypes", id, "data", "video-script.json");

const LINE = { id: "abertura", intent: "hook", narration: "Você não precisa de editor para fazer um vídeo como este.", screen: [{ text: "Sem editor", span: [3, 4], role: "focal" }], direction: "Título grande." };
const one = (/** @type {any} */ over = {}) => validateLinesV2([{ ...LINE, ...over }])[0];
const errOf = (/** @type {any} */ line) => { try { validateLinesV2([line]); return ""; } catch (e) { return /** @type {Error} */ (e).message; } };

test("RF1: a valid line keeps narration, screen with span and role, intent and direction", () => {
  const l = one();
  assert.equal(l.narration, LINE.narration);
  assert.deepEqual(l.screen, [{ text: "Sem editor", span: [3, 4], role: "focal" }]);
  assert.equal(l.intent, "hook");
  assert.equal(l.direction, "Título grande.");
  assert.equal(INTENTS.length, 9);
});

test("RF1: each invalid field is refused with its path", () => {
  assert.match(errOf({ ...LINE, id: "Bad Id" }), /^lines\[0\]\.id/);
  assert.match(errOf({ ...LINE, narration: "" }), /^lines\[0\]\.narration/);
  assert.match(errOf({ ...LINE, narration: "a".repeat(301) }), /^lines\[0\]\.narration.*300/);
  assert.match(errOf({ ...LINE, narration: "<b>oi</b>" }), /^lines\[0\]\.narration/);
  assert.match(errOf({ ...LINE, intent: "zoom" }), /^lines\[0\]\.intent must be one of/);
  assert.match(errOf({ ...LINE, direction: "d".repeat(201) }), /^lines\[0\]\.direction/);
  assert.match(errOf({ ...LINE, screen: [{ text: "x".repeat(61), span: [0, 1] }] }), /^lines\[0\]\.screen\[0\]\.text/);
  assert.match(errOf({ ...LINE, screen: [{ text: "ok", span: [3, 99] }] }), /^lines\[0\]\.screen\[0\]\.span.*11 words/);
  assert.match(errOf({ ...LINE, screen: [{ text: "ok", span: [4, 3] }] }), /^lines\[0\]\.screen\[0\]\.span/);
  assert.match(errOf({ ...LINE, screen: [{ text: "ok", span: [0, 1], role: "huge" }] }), /^lines\[0\]\.screen\[0\]\.role/);
  assert.match(errOf({ ...LINE, screen: "x" }), /^lines\[0\]\.screen/);
  assert.throws(() => validateLinesV2([LINE, LINE]), /lines\[1\]\.id "abertura" is used twice/);
});

test("CP-03: direction is outside the hash; narration, screen and intent change it", () => {
  const base = hashLinesV2([one()]);
  assert.equal(hashLinesV2([one({ direction: "Outra nota completamente diferente." })]), base);
  assert.notEqual(hashLinesV2([one({ narration: "Você não precisa de editor para fazer um vídeo bom." })]), base);
  assert.notEqual(hashLinesV2([one({ screen: [{ text: "Sem edição", span: [3, 4], role: "focal" }] })]), base);
  assert.notEqual(hashLinesV2([one({ screen: [{ text: "Sem editor", span: [3, 5], role: "focal" }] })]), base);
  assert.notEqual(hashLinesV2([one({ intent: "reveal" })]), base);
  assert.equal(hashLinesV2([one()]), base, "deterministic");
});

test("RF3: the narration stays as written, spoken is derived from it and the spans stay over the written words", () => {
  const l = one({ narration: "Em 2026 foram 60% a mais.", screen: [{ text: "60%", span: [3, 3] }, { text: "a mais", span: [4, 5] }] });
  assert.equal(l.narration, "Em 2026 foram 60% a mais.");
  assert.equal(l.spoken, "Em dois mil e vinte e seis foram sessenta por cento a mais.");
  assert.deepEqual(l.screen.map((/** @type {any} */ s) => s.span), [[3, 3], [4, 5]]);
});

test("RF3b: the hash covers the written narration only; spoken is recomputed on read, never trusted", () => {
  const l = one({ narration: "Em 2026 foram 60% a mais.", screen: [] });
  assert.equal(hashLinesV2([l]), hashLinesV2([{ ...l, spoken: "outra coisa" }]));
  const fromFile = toV2({ schema: "video-script@2", lines: [{ ...l, spoken: "adulterado" }] });
  assert.equal(fromFile.lines[0].spoken, l.spoken);
  const old = toV2({ schema: "video-script@2", lines: [{ id: "a", narration: "Oi, tudo bem.", screen: [] }] });
  assert.equal(old.lines[0].spoken, "Oi, tudo bem.", "a stored file without spoken reads the same");
});

test("RF3c: the approval question shows the written narration, not the spoken form", () => {
  const id = newProto();
  const out = executeVideoTool("video_scenes_propose", { title: "T", lines: [{ id: "a", narration: "Em 2026 foram 60% a mais.", screen: [] }] }, { projectDir: fixture.dir, protoId: id });
  const ctx = String(/** @type {any} */ (out.result).context);
  assert.match(ctx, /Em 2026 foram 60% a mais\./);
  assert.doesNotMatch(ctx, /sessenta/);
});

test("CP-04: a video-script@1 is read as @2 and the stored file is not rewritten", () => {
  const id = newProto();
  const v1 = proposeScript(fixture.dir, id, "Titulo", [{ id: "abertura", text: "um video por dia" }, { id: "fim", text: "e so isso" }]);
  assert.equal(v1.schema, "video-script@1");
  const before = fs.readFileSync(scriptPath(id), "utf8");
  const v2 = readScriptV2(fixture.dir, id);
  assert.equal(v2.schema, "video-script@2");
  assert.equal(v2.source, "video-script@1");
  assert.deepEqual(v2.lines[0], { id: "abertura", intent: null, narration: "um video por dia", screen: [{ text: "um video por dia", span: [0, 3], role: "focal" }], direction: "" });
  assert.equal(fs.readFileSync(scriptPath(id), "utf8"), before);
  assert.equal(toV2(null), null);
});

test("RF2: an approved @1 script stays approved for @1 scenes", () => {
  const id = newProto();
  const lines = sampleScenes().scenes.map((/** @type {any} */ s) => ({ id: s.id, text: s.blocks.find((/** @type {any} */ b) => b.type === "kinetic-caption")?.props.text || s.id }));
  proposeScript(fixture.dir, id, "Titulo", lines);
  assert.equal(approveFromReply(fixture.dir, id, "aprovo"), true);
  const script = readScript(fixture.dir, id);
  assert.equal(script.hash, hashLines(script.lines));
  assert.equal(approvalProblem(script, sampleScenes()), null);
});

const LINES_V2 = [
  { id: "abertura", intent: "hook", narration: "Você pode publicar um vídeo por dia sem editor.", screen: [{ text: "1 vídeo por dia", span: [3, 6], role: "focal" }] },
  { id: "fim", intent: "cta", narration: "Comente máquina que eu te mando o passo a passo.", screen: [{ text: "Comenta máquina", span: [0, 1] }] },
];
const sceneDoc = (/** @type {string[]} */ texts) => ({ scenes: texts.map((t, i) => ({ id: LINES_V2[i].id, blocks: [{ type: "kinetic-caption", props: { text: t } }] })) });

test("approval flow @2: proposed, approved only by the person reply, bound to the hash", () => {
  const id = newProto();
  const out = executeVideoTool("video_scenes_propose", { title: "Um video por dia", lines: LINES_V2 }, { projectDir: fixture.dir, protoId: id });
  assert.equal(out.ok, true);
  assert.equal(out.yieldsControl, true);
  assert.match(/** @type {any} */ (out.result).context, /1\. abertura: Você pode publicar um vídeo por dia sem editor\. \[na tela: 1 vídeo por dia\]/);
  const stored = readScript(fixture.dir, id);
  assert.equal(stored.schema, "video-script@2");
  assert.equal(stored.state, "awaiting_approval");
  assert.match(approvalProblem(stored, sceneDoc(["1 vídeo por dia", "Comenta máquina"])) || "", /não foi aprovado/);
  assert.equal(approveFromReply(fixture.dir, id, "muda a primeira"), false);
  assert.equal(approveFromReply(fixture.dir, id, "aprovo"), true);
  const approved = readScript(fixture.dir, id);
  assert.equal(approved.state, "approved");
  assert.equal(approvalProblem(approved, sceneDoc(["1 vídeo por dia", "Comenta máquina"])), null);
});

test("approved @2: a caption that is not an approved screen text is refused; editing the file breaks the approval", () => {
  const id = newProto();
  proposeScript(fixture.dir, id, "T", LINES_V2);
  approveScript(fixture.dir, id, { by: "teste" });
  const script = readScript(fixture.dir, id);
  assert.match(approvalProblem(script, sceneDoc(["texto inventado", "Comenta máquina"])) || "", /'abertura' difere dos textos aprovados\. Aprovados: "1 vídeo por dia"\. Tentado: "texto inventado"\./);
  assert.match(approvalProblem(script, { scenes: [{ id: "outra" }, { id: "fim" }] }) || "", /exatamente os ids/);
  const edited = { ...script, lines: [{ ...script.lines[0], narration: "Narração trocada à mão." }, script.lines[1]] };
  assert.match(approvalProblem(edited, sceneDoc(["1 vídeo por dia", "Comenta máquina"])) || "", /alterado depois da aprovação/);
  fs.writeFileSync(scriptPath(id), JSON.stringify({ ...script, state: "awaiting_approval", lines: edited.lines }));
  assert.throws(() => approveScript(fixture.dir, id, { by: "teste" }), (e) => e instanceof ScriptError && e.code === "script_changed");
});

test("a proposal with a bad line is refused with the path, and @1 input still works through the tool", () => {
  const id = newProto();
  const bad = executeVideoTool("video_scenes_propose", { title: "T", lines: [{ ...LINES_V2[0], intent: "zoom" }] }, { projectDir: fixture.dir, protoId: id });
  assert.equal(bad.ok, false);
  assert.match(String(bad.error), /lines\[0\]\.intent must be one of/);
  const old = executeVideoTool("video_scenes_propose", { title: "T", lines: [{ id: "a", text: "oi" }] }, { projectDir: fixture.dir, protoId: id });
  assert.equal(old.ok, true);
  assert.equal(readScript(fixture.dir, id).schema, "video-script@1");
});

test("RF5: the agent instruction carries the narration rules and the review checklist", () => {
  assert.match(VIDEO_RULES, /narration/);
  assert.match(VIDEO_RULES, /gramática pt-BR/);
  assert.match(VIDEO_RULES, /acentos/);
  assert.match(VIDEO_RULES, /por extenso/);
  assert.match(VIDEO_RULES, /sem fragmento/);
  assert.match(VIDEO_RULES, /hook, reveal, enumerate, contrast, quantify, emphasize, transition-section, demo, cta/);
});

test("RF3d: the caption span moves from written words to spoken words for the timing", () => {
  const { spanOfCaption, narrationOf } = require("../ui/server/services/video-scenes-timing-v2.service");
  const l = one({ narration: "Em 2026 foram 60% a mais.", screen: [{ text: "60%", span: [3, 3] }] });
  assert.deepEqual(spanOfCaption(l, "60%"), [8, 10]);
  assert.equal(narrationOf({ blocks: [] }, l).text, l.spoken);
});
