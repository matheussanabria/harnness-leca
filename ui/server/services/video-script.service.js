// @ts-check
"use strict";
/**
 * The script of a generated video and its human approval (ADR-023, EP-30.05).
 * The agent proposes a script (one line per scene); only a person approves it, and the approval is bound to the
 * hash of the lines. Scenes can be written only for an approved script, with the same ids in the same order.
 * The approval is never a tool: it comes from a person's reply (approveFromReply) or an explicit call (approveScript).
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { getPrototypesBaseDir } = require("./prototype-storage.service");
const { plainTextProblem, MAX_SCENES } = require("./video-scenes-schema.service");
const { hashLinesV2, validateLinesV2, toV2, LineError } = require("./video-script-v2.service");

const SCRIPT_FILE = "data/video-script.json";
const ID_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;
/** A reply counts as approval only when it is short and says so; anything else (an adjustment, a question) does not. */
const APPROVAL_RE = /^\s*(aprovo|aprovado|aprovar|aprovei|pode\s+(seguir|criar|gerar|fazer)|segue|manda\s+ver|isso\s+mesmo|ok|sim)\s*[.!]*\s*$/i;

class ScriptError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} projectDir @param {string} protoId */
function scriptFile(projectDir, protoId) {
  if (!/^[\w-]{1,80}$/.test(protoId || "")) throw new ScriptError("invalid_id", "Invalid prototype id.");
  const protoDir = path.join(getPrototypesBaseDir(projectDir), protoId);
  if (!fs.existsSync(protoDir)) throw new ScriptError("prototype_not_found", `Prototype '${protoId}' not found.`);
  return path.join(protoDir, SCRIPT_FILE);
}

/** @param {{ id: string, text: string }[]} lines @returns {string} */
const hashLines = (lines) => crypto.createHash("sha256").update(JSON.stringify(lines.map((l) => [l.id, l.text]))).digest("hex").slice(0, 12);

/** @param {any} script @returns {string} the hash the script must carry, by its schema (@1 files keep their own hash) */
const hashOfScript = (script) => (script && script.schema === "video-script@2" ? hashLinesV2(script.lines) : hashLines(script.lines));

/** @param {string} file @param {object} doc */
function writeAtomic(file, doc) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, file);
}

/** @param {string} projectDir @param {string} protoId @returns {any | null} the stored script, or null */
function readScript(projectDir, protoId) {
  try { return JSON.parse(fs.readFileSync(scriptFile(projectDir, protoId), "utf8")); } catch (err) {
    if (err instanceof ScriptError) throw err;
    return null;
  }
}

/** @param {string} projectDir @param {string} protoId @returns {any | null} the stored script read as video-script@2 (a @1 is upgraded in memory, the file is never rewritten) */
const readScriptV2 = (projectDir, protoId) => toV2(readScript(projectDir, protoId));

/**
 * Stores a proposed script as awaiting approval. A new proposal always replaces the previous one and drops its approval.
 * @param {string} projectDir @param {string} protoId @param {unknown} title @param {unknown} lines
 */
function proposeScript(projectDir, protoId, title, lines) {
  const t = plainTextProblem(title);
  if (t) throw new ScriptError("title_invalid", `title: ${t.message}`);
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_SCENES) throw new ScriptError("lines_invalid", `lines must be a list of 1 to ${MAX_SCENES} scenes`);
  if (lines.some((l) => l && typeof l === "object" && /** @type {any} */ (l).narration !== undefined)) return proposeScriptV2(projectDir, protoId, /** @type {string} */ (title), lines);
  const seen = new Set();
  const clean = lines.map((l, i) => {
    const line = /** @type {any} */ (l);
    if (!line || typeof line.id !== "string" || !ID_RE.test(line.id)) throw new ScriptError("line_id_invalid", `lines[${i}].id must be lowercase letters, digits and dashes`);
    if (seen.has(line.id)) throw new ScriptError("line_id_duplicate", `lines[${i}].id "${line.id}" is used twice`);
    seen.add(line.id);
    const p = plainTextProblem(line.text);
    if (p) throw new ScriptError("line_text_invalid", `lines[${i}].text: ${p.message}`);
    return { id: line.id, text: line.text.trim() };
  });
  const doc = { schema: "video-script@1", title: /** @type {string} */ (title).trim(), state: "awaiting_approval", hash: hashLines(clean), lines: clean };
  writeAtomic(scriptFile(projectDir, protoId), doc);
  return doc;
}

/** @param {string} projectDir @param {string} protoId @param {string} title @param {unknown[]} lines video-script@2 lines */
function proposeScriptV2(projectDir, protoId, title, lines) {
  let clean;
  try { clean = validateLinesV2(lines); } catch (err) {
    if (err instanceof LineError) throw new ScriptError(err.code, err.message);
    throw err;
  }
  const doc = { schema: "video-script@2", title: title.trim(), state: "awaiting_approval", hash: hashLinesV2(clean), lines: clean };
  writeAtomic(scriptFile(projectDir, protoId), doc);
  return doc;
}

/**
 * Marks the stored script as approved by a person.
 * @param {string} projectDir @param {string} protoId @param {{ by: string, now?: () => Date }} who
 */
function approveScript(projectDir, protoId, { by, now = () => new Date() }) {
  const script = readScript(projectDir, protoId);
  if (!script) throw new ScriptError("no_script", "There is no script to approve.");
  if (script.state !== "awaiting_approval") throw new ScriptError("not_awaiting", "The script is not waiting for approval.");
  if (!String(by || "").trim()) throw new ScriptError("approver_required", "Say who approves.");
  if (script.hash !== hashOfScript(script)) throw new ScriptError("script_changed", "The script file was changed by hand; propose it again.");
  const doc = { ...script, state: "approved", approvedBy: String(by).trim().slice(0, 80), approvedAt: now().toISOString() };
  writeAtomic(scriptFile(projectDir, protoId), doc);
  return doc;
}

/**
 * Approves from what the person typed in the chat, when a script is waiting and the reply is a plain approval.
 * @param {string} projectDir @param {string} protoId @param {string} reply @returns {boolean} true when it approved
 */
function approveFromReply(projectDir, protoId, reply) {
  if (typeof reply !== "string" || !APPROVAL_RE.test(reply)) return false;
  try {
    approveScript(projectDir, protoId, { by: "chat" });
    return true;
  } catch { return false; }
}

/**
 * Stores a script the person edited by hand in the Atelier (EP-30.22): the edit is the approval, so it is written as
 * approved by them, bound to the hash of the lines.
 * @param {string} projectDir @param {string} protoId @param {any} script a video-script@2 document with its lines already clean
 * @param {{ by: string, now?: () => Date }} who @returns {any} the stored document
 */
function saveEditedScript(projectDir, protoId, script, { by, now = () => new Date() }) {
  if (!script || script.schema !== "video-script@2") throw new ScriptError("not_v2", "Only a video-script@2 can be edited.");
  const { source, ...rest } = script;
  const doc = { ...rest, state: "approved", hash: hashLinesV2(script.lines), approvedBy: String(by || "user").trim().slice(0, 80), approvedAt: now().toISOString() };
  writeAtomic(scriptFile(projectDir, protoId), doc);
  return doc;
}

/** Puts back the script read before an edit that failed, so a refused edit leaves nothing written. @param {string} projectDir @param {string} protoId @param {any} doc */
function restoreScript(projectDir, protoId, doc) {
  writeAtomic(scriptFile(projectDir, protoId), doc);
}

/** @param {unknown} t @returns {string} text trimmed, internal whitespace collapsed */
const normText = (t) => String(t ?? "").trim().replace(/\s+/g, " ");

/**
 * Checks that the spoken text of each scene (first kinetic-caption) equals the approved line text.
 * A scene without a kinetic-caption (labels only) is allowed: other block texts are checked only from
 * video-scenes@2 (docs/features/video-do-zero/motion-2/motion-2-contracts.md section 3).
 * @param {any} script @param {any} doc @returns {string | null} the reason it differs, or null
 */
function captionProblem(script, doc) {
  if (script.schema === "video-script@2") return captionProblemV2(script, doc);
  const scenes = Array.isArray(doc && doc.scenes) ? doc.scenes : [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const block = Array.isArray(scene && scene.blocks) ? scene.blocks.find((/** @type {any} */ b) => b && b.type === "kinetic-caption") : null;
    const line = script.lines[i];
    if (!block || !line) continue;
    if (normText(block.props && block.props.text) !== normText(line.text)) {
      return `A fala da cena '${scene.id}' difere do texto aprovado. Aprovado: "${line.text}". Tentado: "${normText(block.props && block.props.text)}". Use o texto aprovado ou proponha um novo roteiro.`;
    }
  }
  return null;
}

/**
 * Same protection for video-script@2: the caption of a scene must be one of the approved screen texts of its line.
 * The spoken text needs no check here: the voice reads the approved narration from the script, never from the scene.
 * @param {any} script @param {any} doc @returns {string | null} the reason it differs, or null
 */
function captionProblemV2(script, doc) {
  const scenes = Array.isArray(doc && doc.scenes) ? doc.scenes : [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const block = Array.isArray(scene && scene.blocks) ? scene.blocks.find((/** @type {any} */ b) => b && b.type === "kinetic-caption") : null;
    const line = script.lines[i];
    if (!block || !line) continue;
    const shown = normText(block.props && block.props.text);
    if (!line.screen.some((/** @type {any} */ s) => normText(s.text) === shown)) {
      const approved = line.screen.map((/** @type {any} */ s) => `"${s.text}"`).join(", ") || "nenhum";
      return `O texto de tela da cena '${scene.id}' difere dos textos aprovados. Aprovados: ${approved}. Tentado: "${shown}". Use um deles ou proponha um novo roteiro.`;
    }
  }
  return null;
}

/**
 * Checks that a scenes document may be written: the script is approved and the scenes are exactly its lines.
 * @param {any} script @param {any} doc @returns {string | null} the reason it may not, or null
 */
function approvalProblem(script, doc) {
  if (!script) return "Ainda não há roteiro. Use video_scenes_propose e espere a pessoa aprovar.";
  if (script.state !== "approved") return "O roteiro ainda não foi aprovado pela pessoa. Espere a resposta dela; não grave cenas antes.";
  if (script.hash !== hashOfScript(script)) return "O roteiro aprovado foi alterado depois da aprovação. Proponha de novo.";
  const ids = Array.isArray(doc && doc.scenes) ? doc.scenes.map((/** @type {any} */ s) => s && s.id) : [];
  const want = script.lines.map((/** @type {any} */ l) => l.id);
  if (ids.length !== want.length || ids.some((id, i) => id !== want[i])) {
    return `As cenas devem ter exatamente os ids do roteiro aprovado, na mesma ordem: ${want.join(", ")}. Para mudar a estrutura, proponha um novo roteiro.`;
  }
  return captionProblem(script, doc);
}

module.exports = { proposeScript, approveScript, approveFromReply, readScript, readScriptV2, hashOfScript, approvalProblem, captionProblem, saveEditedScript, restoreScript, ScriptError, hashLines, SCRIPT_FILE };
