// @ts-check
"use strict";
/**
 * Edits one scene of a video made from scenes without asking the agent (EP-30.22, phase A of the video Atelier).
 * The person changes the narration, the texts on screen, the duration, the background, the transition or the position of
 * a scene. A text edit is the person's own approval, so the script is written as approved by them; the scenes are
 * compiled again and stored in one version. A refused edit leaves nothing written. Audio is cached by the text it speaks,
 * so narrating again synthesizes only the scenes whose text changed.
 */
const { readVideoScenes, saveVideoScenes, compiledStatsOf, VideoScenesError } = require("./video-scenes-store.service");
const { readScript, saveEditedScript, restoreScript } = require("./video-script.service");
const { validateLinesV2, wordCount, LineError } = require("./video-script-v2.service");
const { MIN_SCENE_MS, MAX_SCENE_MS } = require("./video-scenes-schema.service");
const { getProfile, tokensOf } = require("./video-style-profiles.service");
const { TRANSITIONS } = require("./video-recipes");
const { FONTS, fontProps } = require("./video-blocks/adjust");
const { listComponents } = require("./video-components.service");
const { blockV2 } = require("./video-blocks");
const { applyBlockChanges } = require("./video-scene-blocks.service");
const { slotsOf } = require("./video-layouts");
const { checkedSfx } = require("./video-scene-sfx.service");

const CHANGE_KEYS = ["narration", "screen", "dur", "background", "transition_in", "moveTo", "adjust", "addBlock", "removeBlock", "blockSlot", "sfx"];

/** @param {string} code @param {string} message @param {number} [status] */
const refuse = (code, message, status = 422) => new VideoScenesError(status, code, message);

/** @param {string} projectDir @param {string} protoId @returns {{ doc: any, rev: string, script: any }} the stored scenes and script, when the video is editable */
function readForEdit(projectDir, protoId) {
  const stored = readVideoScenes(projectDir, protoId);
  if (!stored) throw refuse("no_video", "Este protótipo não tem um vídeo feito de cenas.", 404);
  const doc = /** @type {any} */ (stored.doc);
  const script = readScript(projectDir, protoId);
  if (doc.schema !== "video-scenes@2" || !script || script.schema !== "video-script@2") {
    throw refuse("edit_unsupported", "Só vídeos de cenas (video-scenes@2) podem ser editados aqui. Peça ao agente para refazer este vídeo.");
  }
  return { doc, rev: stored.rev, script };
}

/**
 * What the Atelier shows: the scenes with their texts and timing, and the choices the person may pick from.
 * @param {string} projectDir @param {string} protoId
 */
function readEditable(projectDir, protoId) {
  const { doc, rev, script } = readForEdit(projectDir, protoId);
  const stats = compiledStatsOf(projectDir, protoId, doc);
  const profile = getProfile(doc.style);
  let total = 0;
  const scenes = doc.scenes.map((/** @type {any} */ s, /** @type {number} */ i) => {
    const line = script.lines.find((/** @type {any} */ l) => l.id === s.id) || { narration: "", screen: [] };
    const dur = stats ? stats.durs[i] : s.dur || 0;
    total += dur;
    return {
      id: s.id, index: i, intent: s.intent || null, layout: s.layout || null, dur, fixedDur: s.dur === undefined ? null : s.dur,
      background: s.background, transition_in: s.transition_in || "cut", narration: line.narration,
      blocks: blocksOf(s, line), freeSlots: slotsOf(s.layout).filter((n) => !s.blocks.some((/** @type {any} */ b) => b.slot === n)), words: wordCount(line.narration), screen: line.screen.map((/** @type {any} */ t) => ({ text: t.text, role: t.role, span: t.span })),
    };
  });
  return {
    rev, title: doc.title, format: doc.format, totalMs: total, scenes, components: listComponents(projectDir),
    options: { backgrounds: profile ? [...tokensOf(profile)] : [], transitions: [...TRANSITIONS], minDur: MIN_SCENE_MS, maxDur: MAX_SCENE_MS },
  };
}

/** @param {any} scene @param {any} line @returns {object[]} the blocks the person can adjust in the preview (none for a scene that came from video-scenes@1) */
function blocksOf(scene, line) {
  if (scene.motion && scene.motion.primary === "legacy") return [];
  return scene.blocks.map((/** @type {any} */ b, /** @type {number} */ index) => ({
    index, type: b.type, slot: b.slot, role: b.role, adjust: b.adjust || {},
    text: b.screen !== undefined ? (line.screen[b.screen] || {}).text || "" : (b.props || {}).text || "",
    fonts: FONTS.filter((f) => fontProps(b.type, f)), focal: b.role === "focal", componentizable: b.role !== "focal" && Boolean(blockV2(b.type)) && blockV2(b.type).text === "none",
  }));
}

/** @param {any} changes @param {number} count @param {number} screens how many screen texts the line has */
function checkChanges(changes, count, screens) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) throw refuse("changes_invalid", "changes deve ser um objeto.", 400);
  const keys = Object.keys(changes);
  if (!keys.length) throw refuse("changes_empty", "Nada para alterar.", 400);
  const unknown = keys.find((k) => !CHANGE_KEYS.includes(k));
  if (unknown) throw refuse("change_unknown", `Alteração desconhecida: ${unknown}. Permitidas: ${CHANGE_KEYS.join(", ")}.`, 400);
  if ("dur" in changes && !(Number.isInteger(changes.dur) && changes.dur >= MIN_SCENE_MS && changes.dur <= MAX_SCENE_MS)) {
    throw refuse("scene_dur_invalid", `A duração deve ser um inteiro de ${MIN_SCENE_MS} a ${MAX_SCENE_MS} ms.`);
  }
  if ("adjust" in changes) {
    const a = changes.adjust;
    if (!a || typeof a !== "object" || !Number.isInteger(a.block) || a.block < 0 || (a.set !== null && (typeof a.set !== "object" || Array.isArray(a.set)))) {
      throw refuse("adjust_invalid", "adjust deve ser { block, set } com set objeto ou null (restaurar).", 400);
    }
  }
  if ("addBlock" in changes && !(changes.addBlock && typeof changes.addBlock.component === "string" && typeof changes.addBlock.slot === "string")) throw refuse("add_block_invalid", "addBlock deve ser { component, slot }.", 400);
  if ("removeBlock" in changes && !Number.isInteger(changes.removeBlock)) throw refuse("remove_block_invalid", "removeBlock deve ser o índice do bloco.", 400);
  if ("blockSlot" in changes && !(changes.blockSlot && Number.isInteger(changes.blockSlot.block) && typeof changes.blockSlot.slot === "string")) throw refuse("block_slot_invalid", "blockSlot deve ser { block, slot }.", 400);
  if ("moveTo" in changes && !(Number.isInteger(changes.moveTo) && changes.moveTo >= 0 && changes.moveTo < count)) throw refuse("move_invalid", `A posição deve ir de 0 a ${count - 1}.`);
  if ("screen" in changes && !(Array.isArray(changes.screen) && changes.screen.length === screens && changes.screen.every((/** @type {unknown} */ t) => typeof t === "string"))) {
    throw refuse("screen_invalid", `screen deve listar os ${screens} textos da cena, na mesma ordem.`);
  }
}

/** @param {any} line @param {any} changes @returns {any} the line as the person wants it; spans stay inside the words of the new narration */
function editedLine(line, changes) {
  const narration = "narration" in changes ? String(changes.narration) : line.narration;
  const last = Math.max(0, wordCount(narration.trim()) - 1);
  const screen = line.screen.map((/** @type {any} */ t, /** @type {number} */ k) => {
    const [a, b] = t.span;
    const span = [Math.min(a, last), Math.min(b, last)];
    return { ...t, text: "screen" in changes ? changes.screen[k] : t.text, span };
  });
  return { ...line, narration, screen, direction: line.direction || undefined };
}

/**
 * @param {string} projectDir @param {string} protoId
 * @param {{ rev: string, sceneId: string, changes: any, by?: string }} edit rev is the one read with the scenes; by is the person
 * @returns {{ rev: string, version: number, warnings: object[] }}
 */
function editScene(projectDir, protoId, { rev, sceneId, changes, by = "user" }) {
  const { doc, rev: current, script } = readForEdit(projectDir, protoId);
  if (rev !== current) throw new VideoScenesError(409, "rev_conflict", "O vídeo mudou desde que foi lido. Recarregue as cenas.", { rev: current });
  const at = doc.scenes.findIndex((/** @type {any} */ s) => s.id === sceneId);
  if (at < 0) throw refuse("scene_not_found", `A cena '${sceneId}' não existe.`, 404);
  const lineAt = script.lines.findIndex((/** @type {any} */ l) => l.id === sceneId);
  if (lineAt < 0) throw refuse("scene_not_found", `A cena '${sceneId}' não está no roteiro.`, 404);
  checkChanges(changes, doc.scenes.length, script.lines[lineAt].screen.length);

  let lines;
  try {
    lines = validateLinesV2(script.lines.map((/** @type {any} */ l, /** @type {number} */ i) => (i === lineAt ? editedLine(l, changes) : { ...l, direction: l.direction || undefined })));
  } catch (err) {
    if (err instanceof LineError) throw refuse(err.code, err.message);
    throw err;
  }
  const scenes = doc.scenes.map((/** @type {any} */ s, /** @type {number} */ i) => {
    if (i !== at) return s;
    const next = { ...s };
    for (const key of ["dur", "background", "transition_in"]) if (key in changes) next[key] = changes[key];
    const blocks = applyBlockChanges(projectDir, s, changes);
    if (blocks) next.blocks = blocks;
    if ("sfx" in changes) next.sfx = checkedSfx(projectDir, protoId, doc, at, changes.sfx);
    return next;
  });
  if ("moveTo" in changes) {
    const [moved] = scenes.splice(at, 1);
    scenes.splice(changes.moveTo, 0, moved);
    lines.splice(changes.moveTo, 0, ...lines.splice(lineAt, 1));
  }

  const textual = ["narration", "screen", "moveTo"].some((k) => k in changes); // a layout-only edit leaves the approved script alone
  const edited = textual ? saveEditedScript(projectDir, protoId, { ...script, lines }, { by }) : script;
  try {
    return saveVideoScenes(projectDir, protoId, { ...doc, script_hash: edited.hash, scenes }, { rev, author: by, message: `Cena '${sceneId}' editada` });
  } catch (err) {
    if (textual) restoreScript(projectDir, protoId, script);
    throw err;
  }
}

module.exports = { readEditable, editScene };
