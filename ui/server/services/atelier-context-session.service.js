// @ts-check
// EP-15.09: what each resumed engine session already received, so the next message carries only what changed.
// The state lives in memory on purpose: a restarted server, an unknown session or a failed run all fall back to the
// full context, which is always safe.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { buildProtoContext, focusedScreenIds } = require("./atelier-proto-context.service");
const { protoHash } = require("./atelier-proto-map.service");
const { buildMotionContext } = require("./motion-context.service");
const { buildVideoContext } = require("./video-scenes-context.service");
const { dsGuideFor } = require("./atelier-ds-guard.service");

/** Engines whose server side really keeps the conversation. The others always get the full context. */
const RESUMABLE = new Set(["claude", "codex", "opencode"]);
/** After this many delta messages the full context goes again, in case the engine compacted it away. */
const MAX_DELTAS = 10;
const MAX_SESSIONS = 200;
const MAX_FILE_CHARS = 60000;

/** @typedef {{ instruction: string, extras: Record<string,string>, screens: Record<string,string>, css: string, full: Set<string>, deltas: number }} Known */
/** @type {Map<string, Known>} */
const sessions = new Map();

const digest = (/** @type {string} */ t) => crypto.createHash("sha256").update(t).digest("hex").slice(0, 12);

function readText(/** @type {string} */ file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return ""; }
}

function readState(/** @type {string} */ projectDir, /** @type {string} */ protoId) {
  const dir = path.join(projectDir, "design", "prototypes", protoId);
  let files = [];
  try { files = fs.readdirSync(path.join(dir, "screens")).filter((f) => f.endsWith(".html")).sort(); } catch { /* no screens yet */ }
  let registered = [];
  try { registered = (JSON.parse(readText(path.join(dir, "proto.json"))).screens || []).map((/** @type {{id:string}} */ s) => s.id); } catch { /* unreadable manifest */ }
  return {
    screens: files.map((f) => ({ id: f.slice(0, -5), html: readText(path.join(dir, "screens", f)) })),
    css: readText(path.join(dir, "styles", "proto.css")),
    registered,
    extras: { guide: dsGuideFor(projectDir, dir) || "", motion: buildMotionContext(dir) || "", video: buildVideoContext(dir) || "" },
  };
}

const block = (/** @type {string} */ title, /** @type {string} */ lang, /** @type {string} */ text) =>
  `${title}\n\`\`\`${lang}\n${text.length > MAX_FILE_CHARS ? `${text.slice(0, MAX_FILE_CHARS)}\n<!-- cortado: leia o arquivo -->` : text}\n\`\`\``;

/** Only what differs from what the session already has. */
function buildDelta(/** @type {Known} */ known, /** @type {ReturnType<typeof readState>} */ state, /** @type {{protoId: string, dir: string, prompt: string}} */ { protoId, dir, prompt }) {
  const parts = [];
  for (const [key, text] of Object.entries(state.extras)) if (text && digest(text) !== known.extras[key]) parts.push(text);
  if (state.css !== known.css) {
    const appended = known.css && state.css.startsWith(known.css.trimEnd());
    parts.push(appended
      ? block("### styles/proto.css (somente o trecho ACRESCENTADO desde a última mensagem)", "css", state.css.slice(known.css.trimEnd().length).trim())
      : block("### styles/proto.css (alterado: conteúdo atual)", "css", state.css));
  }
  const focus = focusedScreenIds(prompt);
  for (const s of state.screens) {
    const changed = known.screens[s.id] !== digest(s.html);
    if (!changed && !(focus.has(s.id) && !known.full.has(s.id))) continue;
    parts.push(block(`### screens/${s.id}.html (${changed ? "alterada fora desta conversa" : "tela em edição"}: conteúdo COMPLETO)`, "html", s.html));
  }
  const removed = Object.keys(known.screens).filter((id) => !state.screens.some((s) => s.id === id));
  if (removed.length) parts.push(`Telas removidas: ${removed.join(", ")}.`);
  const header = `## Estado ATUAL do protótipo "${protoId}" | hash ${protoHash(state)}`;
  const note = parts.length
    ? "Valem o contexto e as regras já enviados nesta conversa; abaixo está somente o que mudou."
    : "Nada mudou desde a sua última resposta: valem o contexto e as regras já enviados nesta conversa.";
  return [header, `${note} Para ver um arquivo que não está na conversa, leia-o em ${dir} antes de reescrever.`, ...parts].join("\n\n");
}

/**
 * One run's view of the session memory.
 * @param {{ engine: string, sessionId?: string, projectDir: string, protoId: string, prompt?: string, instruction?: string }} opts
 */
function openContextSession({ engine, sessionId = "", projectDir, protoId, prompt = "", instruction = "" }) {
  const keyOf = (/** @type {string} */ id) => `${path.join(projectDir, protoId)}::${engine}::${id}`;
  const tracked = RESUMABLE.has(engine);
  const stored = tracked && sessionId ? sessions.get(keyOf(sessionId)) : undefined;
  const known = stored && stored.instruction === digest(instruction) && stored.deltas < MAX_DELTAS ? stored : undefined;
  let sent = "";
  let current = sessionId;
  let restarted = false;

  const full = () => buildProtoContext({ projectDir, protoId, prompt });

  const api = {
    incremental: !!known,
    context() {
      sent = known ? buildDelta(known, readState(projectDir, protoId), { protoId, prompt, dir: path.join(projectDir, "design", "prototypes", protoId) }) : full();
      return sent;
    },
    /** The engine lost the session and opened another one: returns the full context to send instead. */
    restart() {
      restarted = true;
      sent = full();
      return sent;
    },
    track(/** @type {string} */ id) { if (id) current = id; },
    /** The run ended with an answer: the session now knows what is on disk (including what the agent wrote). */
    commit() {
      if (!tracked || !current || !sent) return; // nothing was sent (context failed): keep the previous state
      const state = readState(projectDir, protoId);
      const keep = known && !restarted ? known : undefined;
      const seen = new Set(keep ? keep.full : []);
      for (const s of state.screens) {
        const before = keep?.screens[s.id];
        // Seen in full: it was in the text sent, or it changed during this run (the agent wrote it).
        if (sent.includes(s.html) || (before !== undefined && before !== digest(s.html))) seen.add(s.id);
      }
      if (sessionId && sessionId !== current) sessions.delete(keyOf(sessionId));
      sessions.delete(keyOf(current));
      sessions.set(keyOf(current), {
        instruction: digest(instruction),
        extras: Object.fromEntries(Object.entries(state.extras).map(([k, v]) => [k, digest(v)])),
        screens: Object.fromEntries(state.screens.map((s) => [s.id, digest(s.html)])),
        css: state.css,
        full: seen,
        deltas: keep ? keep.deltas + 1 : 0,
      });
      if (sessions.size > MAX_SESSIONS) sessions.delete(/** @type {string} */ (sessions.keys().next().value));
    },
    /** End of a run that returned: a cancelled one may still resolve as "completed" when the engine exits cleanly. */
    settle(/** @type {string} */ status, aborted = false) {
      if (aborted || status === "aborted") api.forget();
      else api.commit();
    },
    /** The run failed or was cancelled: nothing is assumed to have arrived. */
    forget() {
      for (const id of [sessionId, current]) if (id) sessions.delete(keyOf(id));
    },
  };
  return api;
}

module.exports = { openContextSession, MAX_DELTAS };
