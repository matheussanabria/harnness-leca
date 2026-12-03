// @ts-check
"use strict";
/**
 * Atelier agent tools for videos made from scenes (ADR-023, EP-30.05). The agent edits data (video-scenes@1), never
 * HTML or animation code. A script is proposed first and written only after a person approves it; validation errors
 * go back to the model as the tool result so it can fix and resend.
 */
const { saveVideoScenes, readVideoScenes, VideoScenesError } = require("./video-scenes-store.service");
const { proposeScript, readScript, approvalProblem, ScriptError } = require("./video-script.service");
const { BLOCK_TYPES } = require("./video-scenes-schema.service");

const MAX_REPORTED_ERRORS = 8;
const PATCHABLE = ["dur", "background", "blocks", "transition_in", "sfx"];

/** Short rules for prompts (tag-based engines and the proto context). */
const VIDEO_RULES = `Vídeo do zero (cenas): um vídeo é JSON video-scenes@1 {"schema":"video-scenes@1","title":"...","format":"9:16","fps":30,"style":"editorial","scenes":[{"id":"abertura","dur":3000,"background":"bg-a","blocks":[{"type":"kinetic-caption","props":{"text":"...","accentWords":["..."]}}]}]}. Você escreve DADOS, nunca HTML.
Regras de estilo: uma ideia por cena; 1 a 4 palavras por batida; cena de 2 a 6 s (dur em ms, de 1000 a 10000, soma até 60000); a última cena é a chamada final (cta-comment). Fundos: bg-a (escuro), bg-b (creme), bg-c (terracota). Blocos: ${[...BLOCK_TYPES].join(", ")}. Texto puro de até 120 caracteres, sem marcação nem link. Ideia própria sobre o tema da pessoa: nunca copie fala ou roteiro de terceiros.
Fluxo: 1) proponha o roteiro e PARE para a pessoa aprovar; 2) só depois de aprovado, grave as cenas com os MESMOS ids do roteiro, na mesma ordem.
- Roteiro: <tool name="video_scenes_propose">{"title":"...","lines":[{"id":"abertura","text":"1 vídeo por dia"},{"id":"fim","text":"Comenta máquina"}]}</tool>
- Cenas (depois de aprovado): <tool name="video_scenes_write">{"doc":{...video-scenes@1...}}</tool>
- Ajustar uma cena: <tool name="video_scenes_patch">{"scene":"abertura","changes":{"dur":4000,"blocks":[...]}}</tool>`;

const VIDEO_TOOL_DEFINITIONS = [
  {
    name: "video_scenes_propose",
    description: "Propõe o roteiro de um vídeo (uma linha por cena) e suspende para a pessoa aprovar. Não grava cenas. Use antes de qualquer video_scenes_write.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título do vídeo, texto puro até 120 caracteres" },
        lines: { type: "array", description: "Roteiro: uma linha por cena, na ordem do vídeo", items: { type: "object", properties: { id: { type: "string", description: "id da cena: minúsculas, números e hífen" }, text: { type: "string", description: "o que a cena diz, até 120 caracteres" } }, required: ["id", "text"] } },
      },
      required: ["title", "lines"],
    },
  },
  {
    name: "video_scenes_write",
    description: "Grava o documento video-scenes@1 inteiro e o compila em tela e timeline. Só funciona com o roteiro aprovado, e as cenas têm de ter os ids do roteiro, na mesma ordem.",
    parameters: { type: "object", properties: { doc: { type: "object", description: `video-scenes@1 completo. Blocos: ${[...BLOCK_TYPES].join(", ")}.` } }, required: ["doc"] },
  },
  {
    name: "video_scenes_patch",
    description: "Altera uma cena do vídeo já gravado (dur, background, blocks, transition_in ou sfx). Não cria nem remove cenas.",
    parameters: { type: "object", properties: { scene: { type: "string", description: "id da cena" }, changes: { type: "object", description: `Campos a trocar: ${PATCHABLE.join(", ")}` } }, required: ["scene", "changes"] },
  },
];

/** Readable failure for the model: path and message per error, capped. @param {unknown} err */
function describeError(err) {
  if (err instanceof VideoScenesError) {
    const errors = Array.isArray(/** @type {any} */ (err.details).errors) ? /** @type {any} */ (err.details).errors : [];
    if (!errors.length) return `${err.message} (${err.code})`;
    const lines = errors.slice(0, MAX_REPORTED_ERRORS).map((/** @type {any} */ e) => `${e.path || "(raiz)"}: ${e.message}`);
    const more = errors.length > MAX_REPORTED_ERRORS ? ` (+${errors.length - MAX_REPORTED_ERRORS} erros)` : "";
    return `Vídeo inválido, nada foi gravado. Corrija e reenvie: ${lines.join("; ")}${more}`;
  }
  if (err instanceof ScriptError) return `${err.message} (${err.code})`;
  return `Falha ao gravar o vídeo: ${/** @type {Error} */ (err)?.message || String(err)}`;
}

/** @param {{ rev: string, version: number, warnings: any[], stats: any }} saved @param {string} message */
function okResult(saved, message) {
  const result = { message, rev: saved.rev, scenes: saved.stats.scenes, tracks: saved.stats.tracks, duration: saved.stats.duration };
  return saved.warnings.length ? { ...result, warnings: saved.warnings.map((w) => `${w.path}: ${w.message}`) } : result;
}

/**
 * @param {string} name
 * @param {any} args
 * @param {{ projectDir: string, protoId: string, author?: string }} ctx
 * @returns {{ ok: boolean, result?: object, error?: string, yieldsControl?: boolean }}
 */
function executeVideoTool(name, args, ctx) {
  const { projectDir, protoId } = ctx;
  const author = ctx.author || "agent";
  try {
    if (name === "video_scenes_propose") {
      const script = proposeScript(projectDir, protoId, args?.title, args?.lines);
      const list = script.lines.map((/** @type {any} */ l, i) => `${i + 1}. ${l.id}: ${l.text}`).join("\n");
      return { ok: true, yieldsControl: true, result: { type: "question", question: `Roteiro "${script.title}" (${script.lines.length} cenas). Aprova? Responda "aprovo", ou diga o que ajustar.`, options: ["Aprovo", "Quero ajustar"], context: list } };
    }
    if (name === "video_scenes_write") {
      const problem = approvalProblem(readScript(projectDir, protoId), args?.doc);
      if (problem) return { ok: false, error: problem };
      const current = readVideoScenes(projectDir, protoId);
      const saved = saveVideoScenes(projectDir, protoId, args?.doc, { rev: current ? current.rev : null, author, message: "Video scenes written by the agent" });
      return { ok: true, result: okResult(saved, "Vídeo gravado e compilado.") };
    }
    if (name === "video_scenes_patch") {
      const current = readVideoScenes(projectDir, protoId);
      if (!current) return { ok: false, error: "Ainda não há vídeo gravado. Use video_scenes_write primeiro." };
      const changes = args?.changes && typeof args.changes === "object" ? args.changes : null;
      const bad = changes ? Object.keys(changes).filter((k) => !PATCHABLE.includes(k)) : ["changes"];
      if (!changes || bad.length) return { ok: false, error: `changes deve ter só estes campos: ${PATCHABLE.join(", ")}.` };
      const doc = /** @type {any} */ (structuredClone(current.doc));
      const scene = doc.scenes.find((/** @type {any} */ s) => s.id === args?.scene);
      if (!scene) return { ok: false, error: `Não existe a cena '${args?.scene}'. Ids: ${doc.scenes.map((/** @type {any} */ s) => s.id).join(", ")}.` };
      Object.assign(scene, changes);
      const script = readScript(projectDir, protoId);
      const problem = script ? approvalProblem(script, doc) : "Ainda não há roteiro aprovado para este vídeo.";
      if (problem) return { ok: false, error: problem };
      const saved = saveVideoScenes(projectDir, protoId, doc, { rev: current.rev, author, message: `Scene ${scene.id} adjusted by the agent` });
      return { ok: true, result: okResult(saved, `Cena '${scene.id}' ajustada.`) };
    }
    return { ok: false, error: `Ferramenta desconhecida: "${name}".` };
  } catch (err) {
    return { ok: false, error: describeError(err) };
  }
}

/** @param {string} name */
const isVideoTool = (name) => VIDEO_TOOL_DEFINITIONS.some((d) => d.name === name);

module.exports = { VIDEO_TOOL_DEFINITIONS, VIDEO_RULES, executeVideoTool, isVideoTool, describeError };
