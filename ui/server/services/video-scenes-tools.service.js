// @ts-check
"use strict";
/**
 * Atelier agent tools for videos made from scenes (ADR-023, EP-30.05). The agent edits data (video-scenes@2, EP-30.17; a
 * video-scenes@1 document is still accepted), never HTML or animation code. A script is proposed first and written only after a person approves it; validation errors
 * go back to the model as the tool result so it can fix and resend.
 */
const { saveVideoScenes, readVideoScenes, VideoScenesError } = require("./video-scenes-store.service");
const { proposeScript, readScript, approvalProblem, ScriptError } = require("./video-script.service");
const { VIDEO_RULES_V2 } = require("./video-scenes-rules-v2.service");
const { BLOCK_TYPES_V2 } = require("./video-blocks");
const { illustrationProblem } = require("./video-scenes-illustration.service");

const MAX_REPORTED_ERRORS = 8;
const PATCHABLE = ["dur", "background", "blocks", "transition_in", "sfx"];
const PATCHABLE_V2 = [...PATCHABLE, "layout", "motion"]; // intent stays the approved one; a new idea needs a new script

/** Short rules for prompts (tag-based engines and the proto context). The scenes part comes from the registries (rules-v2). */
const VIDEO_RULES = `Vídeo do zero (cenas): um vídeo é um roteiro aprovado pela pessoa mais um documento de cenas. Você escreve DADOS, nunca HTML.
Regras de estilo: uma ideia por cena; 1 a 4 palavras por batida; cena de 2 a 6 s (soma até 60000 ms); a última cena é a chamada final (intent cta). Fundos: bg-a (escuro), bg-b (creme), bg-c (terracota). Texto puro de até 120 caracteres, sem marcação nem link. Ideia própria sobre o tema da pessoa: nunca copie fala ou roteiro de terceiros.
Abertura: se o pedido cita um método ou lista (5W2H, 3 passos), a primeira linha apresenta o assunto e o método na narração e no texto de tela focal, sem trocar por um gancho.
Fluxo: 1) proponha o roteiro e PARE para a pessoa aprovar; 2) só depois de aprovado, grave as cenas com os MESMOS ids do roteiro, na mesma ordem.
- Roteiro: <tool name="video_scenes_propose">{"title":"...","lines":[{"id":"abertura","intent":"hook","narration":"Você pode publicar um vídeo por dia sem editor.","screen":[{"text":"1 vídeo por dia","span":[3,6],"role":"focal"}],"direction":"número grande"},{"id":"fim","intent":"cta","narration":"Comente máquina que eu te mando o passo a passo.","screen":[{"text":"Comenta máquina","span":[0,1]}]}]}</tool>
Narração e texto de tela são campos separados. narration: o que a voz lê, em português do Brasil gramatical e completo, com acentos, até 300 caracteres, escrita normal (pode usar "60%"; o sistema escreve por extenso só para a voz), sem telegrama. screen[].text: o que aparece escrito, até 60 caracteres, pode ser fragmento. span [i,j]: a primeira e a última palavra da narração como escrita (contadas de 0) que o texto de tela acompanha. intent, um de: hook, reveal, enumerate, contrast, quantify, emphasize, transition-section, demo, cta. direction: nota livre, não é falada nem desenhada.
Revisão antes de propor (faça, sem mostrar): 1) gramática pt-BR (concordância, regência, crase, colocação pronominal brasileira); 2) acentos e cedilhas em todas as palavras; 3) a narração é a forma escrita que a pessoa aprova; a forma falada (números, siglas) é derivada pelo sistema; 4) cada narração é frase completa, sem fragmento nem lista solta, com vírgula onde a voz respira; 5) cada span aponta para as palavras certas. Corrija e só então proponha.
O texto de tela das cenas gravadas deve ser um dos aprovados em screen[].
- Cenas (depois de aprovado): <tool name="video_scenes_write">{"doc":{...video-scenes@2...}}</tool>
${VIDEO_RULES_V2}
- Ajustar uma cena: <tool name="video_scenes_patch">{"scene":"abertura","changes":{"dur":4000,"blocks":[...]}}</tool>
- Narrar (depois das cenas gravadas, só com roteiro aprovado): <tool name="video_narrate">{}</tool>. Ajustar cenas depois disso exige narrar de novo.`;

const LINE_PROPS = {
  id: { type: "string", description: "id da cena: minúsculas, números e hífen" },
  text: { type: "string", description: "formato antigo (video-script@1): o que a cena diz e mostra, até 120 caracteres. Prefira narration e screen" },
  narration: { type: "string", description: "o que a voz lê: frase completa em português do Brasil, com acentos, até 300 caracteres" },
  screen: { type: "array", description: "textos de tela, até 60 caracteres cada", items: { type: "object", properties: { text: { type: "string" }, span: { type: "array", items: { type: "integer" }, description: "[i, j]: primeira e última palavra da narração, de 0" }, role: { type: "string", description: "focal, secondary, label ou background" } }, required: ["text"] } },
  intent: { type: "string", description: "hook, reveal, enumerate, contrast, quantify, emphasize, transition-section, demo ou cta" },
  direction: { type: "string", description: "nota livre até 200 caracteres; não é falada nem desenhada" },
};

const VIDEO_TOOL_DEFINITIONS = [
  {
    name: "video_scenes_propose",
    description: "Propõe o roteiro de um vídeo (uma linha por cena) e suspende para a pessoa aprovar. Não grava cenas. Use antes de qualquer video_scenes_write.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título do vídeo, texto puro até 120 caracteres" },
        lines: { type: "array", description: "Roteiro: uma linha por cena, na ordem do vídeo", items: { type: "object", properties: LINE_PROPS, required: ["id"] } },
      },
      required: ["title", "lines"],
    },
  },
  {
    name: "video_scenes_write",
    description: `Grava o documento video-scenes@2 inteiro (intenção, layout, papéis, receitas) e o compila em tela e timeline. Só funciona com o roteiro aprovado, com script_hash igual ao dele e as cenas com os ids do roteiro, na mesma ordem. Um erro lista cada campo com o caminho: corrija e reenvie.

${VIDEO_RULES_V2}`,
    parameters: { type: "object", properties: { doc: { type: "object", description: `video-scenes@2 completo: schema, title, format 9:16, fps, style, script_hash, scenes[{id, intent, layout, background, blocks[{type, role, slot, screen, props}], motion, transition_in, sfx}]. Blocos: ${BLOCK_TYPES_V2.join(", ")}.` } }, required: ["doc"] },
  },
  {
    name: "video_scenes_patch",
    description: `Altera uma cena do vídeo já gravado (${PATCHABLE_V2.join(", ")}). Não cria nem remove cenas, e o texto de tela continua o do roteiro aprovado.`,
    parameters: { type: "object", properties: { scene: { type: "string", description: "id da cena" }, changes: { type: "object", description: `Campos a trocar: ${PATCHABLE_V2.join(", ")}` } }, required: ["scene", "changes"] },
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
      const list = script.lines.map((/** @type {any} */ l, i) => `${i + 1}. ${l.id}: ${l.narration === undefined ? l.text : `${l.narration}${l.screen.length ? ` [na tela: ${l.screen.map((/** @type {any} */ s) => s.text).join(" | ")}]` : ""}`}`).join("\n");
      return { ok: true, yieldsControl: true, result: { type: "question", question: `Roteiro "${script.title}" (${script.lines.length} cenas). Aprova? Responda "aprovo", ou diga o que ajustar.`, options: ["Aprovo", "Quero ajustar"], context: list } };
    }
    if (name === "video_scenes_write") {
      const problem = approvalProblem(readScript(projectDir, protoId), args?.doc);
      if (problem) return { ok: false, error: problem };
      const bare = illustrationProblem(args?.doc);
      if (bare) return { ok: false, error: bare };
      const current = readVideoScenes(projectDir, protoId);
      const saved = saveVideoScenes(projectDir, protoId, args?.doc, { rev: current ? current.rev : null, author, message: "Video scenes written by the agent" });
      return { ok: true, result: okResult(saved, "Vídeo gravado e compilado.") };
    }
    if (name === "video_scenes_patch") {
      const current = readVideoScenes(projectDir, protoId);
      if (!current) return { ok: false, error: "Ainda não há vídeo gravado. Use video_scenes_write primeiro." };
      const changes = args?.changes && typeof args.changes === "object" ? args.changes : null;
      const doc = /** @type {any} */ (structuredClone(current.doc));
      const allowed = doc.schema === "video-scenes@2" ? PATCHABLE_V2 : PATCHABLE;
      const bad = changes ? Object.keys(changes).filter((k) => !allowed.includes(k)) : ["changes"];
      if (!changes || bad.length) return { ok: false, error: `changes deve ter só estes campos: ${allowed.join(", ")}.` };
      const scene = doc.scenes.find((/** @type {any} */ s) => s.id === args?.scene);
      if (!scene) return { ok: false, error: `Não existe a cena '${args?.scene}'. Ids: ${doc.scenes.map((/** @type {any} */ s) => s.id).join(", ")}.` };
      Object.assign(scene, changes);
      const script = readScript(projectDir, protoId);
      const problem = script ? approvalProblem(script, doc) : "Ainda não há roteiro aprovado para este vídeo.";
      if (problem) return { ok: false, error: problem };
      const bare = changes.blocks ? illustrationProblem({ schema: doc.schema, scenes: [scene] }) : null;
      if (bare) return { ok: false, error: bare };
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
