// @ts-check
// Controller para execução do Atelier Agent Loop via SSE (EP-15.05).
const path = require("path");
const { getProjects, send, readJsonBody, slugs } = require("../config");
const { createAtelierAgentLoop } = require("../services/atelier-agent-loop.service");
const { buildGeminiModelTurn, buildOpenCodeModelTurn } = require("../services/atelier-engine-adapters.service");
const { buildEngineModelTurn } = require("../services/atelier-cli-engine-turn.service");
const { engines } = require("../../../tools/lib/engines");
const { finalizeVersion } = require("../services/atelier-tools.service");
const { openContextSession } = require("../services/atelier-context-session.service");
const { measurePrompt, formatPromptMetrics } = require("../services/atelier-prompt-metrics.service");
const { TOOL_INSTRUCTION, TOOL_REMINDER } = require("../services/atelier-tool-instruction.service");
const { loadEnv } = require("../../../tools/lib/env");
const { describeError, errorEvent } = require("../../../tools/lib/engines/errors");

/**
 * Inicia ou retoma o loop do agente para um protótipo com streaming SSE.
 * Endpoint: POST /api/project/:slug/design/prototypes/:protoId/agent-run
 */
async function apiPrototypesAgentRun({ req, res, params: [slug, protoId] }) {
  if (!slugs().includes(slug)) return send(res, 404, { error: "Projeto não encontrado" });

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return send(res, 400, { error: "Payload JSON inválido" });
  }

  const { prompt = "", engine = "gemini", model, effort = "medium", author = "agent", maxTurns, sessionId } = body || {};

  const projectDir = path.join(getProjects(), slug);
  loadEnv();
  const startedAt = Date.now();
  console.log(`[agent-run] ${protoId} engine=${engine} model=${model || "(padrão do servidor)"} effort=${effort}`);

  // Gemini com chave e modelo gemini-* usa a API (tool-use nativo); OpenCode tem fluxo v2 próprio; qualquer outro
  // motor (claude, codex, ollama, gemini via Antigravity) roda pelo motor do harness em modo somente leitura.
  let modelTurn;
  let context; // EP-15.09: what this engine session already knows
  const openContext = (/** @type {string} */ id) => openContextSession({ engine, sessionId: id, projectDir, protoId, prompt, instruction: TOOL_INSTRUCTION });
  let nativeTools = false; // the Gemini API gets tool schemas instead of the text instruction
  let resumed = false;
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (engine === "gemini" && geminiKey && (!model || /^gemini/i.test(model))) {
    nativeTools = true;
    modelTurn = buildGeminiModelTurn({ key: geminiKey, model: model || "gemini-3.7-flash", effort });
  } else if (engine === "opencode") {
    resumed = !!sessionId;
    context = openContext(sessionId || "");
    modelTurn = buildOpenCodeModelTurn({ model, effort, sessionId, instructionSent: context.incremental, onSessionLost: () => context.restart() });
  } else {
    const impl = engines.get(engine);
    if (!impl) return send(res, 400, { error: `Motor '${engine}' não suportado.` });
    // Id de sessão de outro motor (ex.: "ses_..." do OpenCode) não vale aqui: sem sessão, o histórico vai por texto.
    const nativeSession = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId || "") ? sessionId : "";
    resumed = !!nativeSession;
    context = openContext(nativeSession);
    modelTurn = buildEngineModelTurn({ impl, engine, slug, model, effort, sessionId: nativeSession, instructionSent: context.incremental });
  }

  context = context || openContext(""); // the Gemini API keeps no session: always the full context

  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });

  // Sem bytes por muito tempo o navegador/túnel derruba o fluxo ("network error"): envia cabeçalhos já e um ping periódico.
  res.flushHeaders?.();
  const heartbeat = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) res.write(": ping\n\n");
  }, 15000);
  res.on("close", () => clearInterval(heartbeat));

  const abortController = new AbortController();
  res.on("close", () => { if (!res.writableFinished) abortController.abort(); });

  const emit = (data) => {
    try {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    } catch {}
  };

  // Telas gravadas sem atelier_complete (erro, queda, cancelamento) ficariam sem versão: a interface seguiria na anterior.
  let wrote = false;
  let completed = false;
  try {
    const loop = createAtelierAgentLoop({
      projectDir,
      protoId,
      author,
      maxTurns,
      modelTurn,
      getContext: () => {
        const text = context.context();
        const instruction = nativeTools ? "" : context.incremental ? TOOL_REMINDER : TOOL_INSTRUCTION;
        const sizes = measurePrompt({ context: text, instruction, request: prompt });
        console.log(`[agent-run] ${protoId} ${formatPromptMetrics(sizes, { resumed })} incremental=${context.incremental}`);
        return text;
      },
    });

    const result = await loop.run(prompt, {
      signal: abortController.signal,
      onEvent: (event) => {
        if (event.type === "session") context.track(event.sessionId);
        if (event.type === "tool_exec_end" && event.ok && (event.name === "atelier_write_screen" || event.name === "atelier_patch_styles")) wrote = true;
        if (event.type === "complete") completed = true;
        if (["turn_start", "turn_end", "tool_exec_start", "tool_exec_end", "complete", "yield", "error"].includes(event.type)) {
          console.log(`[agent-run] +${((Date.now() - startedAt) / 1000).toFixed(1)}s ${event.type}${event.turn ? ` turno ${event.turn}` : ""}${event.name ? ` ${event.name}` : ""}${event.type === "tool_exec_end" ? (event.ok ? " ok" : " ERRO") : ""}`);
        }
        emit(event);
      },
    });

    context.settle(result.status, abortController.signal.aborted);
    emit({ type: "done", result });
  } catch (err) {
    context.forget();
    console.log(`[agent-run] +${((Date.now() - startedAt) / 1000).toFixed(1)}s falhou: ${err.message || err}`);
    emit(errorEvent(describeError(err, { engine })));
  } finally {
    if (wrote && !completed) {
      try {
        const version = finalizeVersion(path.join(projectDir, "design", "prototypes", protoId), { author, message: "Execução interrompida: alterações já gravadas foram preservadas" });
        console.log(`[agent-run] execução incompleta: alterações salvas como v${version}`);
        emit({ type: "partial_saved", version });
      } catch (e) {
        console.log("[agent-run] não foi possível salvar a versão parcial:", e.message);
      }
    }
    try {
      res.end();
    } catch {}
  }
}

module.exports = {
  apiPrototypesAgentRun,
};
