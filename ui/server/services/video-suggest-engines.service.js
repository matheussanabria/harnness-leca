// @ts-check
"use strict";
/**
 * Engines that can suggest clips (EP-28.03). v1 runs two: `ollama` (on this machine, models from the installed list)
 * and `claude` (the Claude CLI, data leaves the machine). Gemini, Codex and OpenCode are listed as `soon` and cannot
 * be chosen yet. The probes are injectable so tests never touch the real CLI or daemon.
 */
const catalog = require("../../../tools/lib/engines/catalog.json");

const CLAUDE_MODELS = ["haiku", "sonnet"];
const SOON = ["gemini", "codex", "opencode"];

/**
 * @typedef {{ id: string, label: string, note: string }} EngineModel
 * @typedef {{ id: string, label: string, where: "local" | "remote", available: boolean, reason?: string, models: EngineModel[], readsImages: false, soon?: true }} SuggestEngine
 * @typedef {{ claudeAvailable: () => Promise<boolean>, ollamaHealth: () => Promise<{ ok: boolean }>, ollamaModels: () => Promise<{ name: string, sizeMb: number }[]> }} Probes
 */

/** The real probes, loaded when first needed. @returns {Probes} */
function realProbes() {
  const ollama = require("../../../tools/lib/runtime/ollama-client");
  return {
    claudeAvailable: async () => Boolean((await require("../../../tools/lib/engines").engines.get("claude")?.status(catalog.claude))?.available),
    ollamaHealth: () => ollama.checkHealth(),
    ollamaModels: () => ollama.listInstalledModels(),
  };
}

/** @param {() => Promise<any>} fn @param {any} fallback */
const safely = async (fn, fallback) => { try { return await fn(); } catch { return fallback; } };

/** @param {Probes} [probes] @returns {Promise<SuggestEngine[]>} local first, then remote, then the ones coming soon */
async function listEngines(probes) {
  const p = probes || realProbes();
  const [claudeOk, health, installed] = await Promise.all([safely(p.claudeAvailable, false), safely(p.ollamaHealth, { ok: false }), safely(p.ollamaModels, [])]);
  /** @type {SuggestEngine} */
  const ollama = {
    id: "ollama", label: "Ollama (neste computador)", where: "local", available: Boolean(health.ok), readsImages: false,
    models: health.ok ? installed.map((/** @type {{ name: string, sizeMb: number }} */ m) => ({ id: m.name, label: m.name, note: m.sizeMb ? `${m.sizeMb} MB, roda neste computador` : "roda neste computador" })) : [],
  };
  if (!ollama.available) ollama.reason = "O Ollama nao esta ligado neste computador.";
  else if (!ollama.models.length) { ollama.available = false; ollama.reason = "Nenhum modelo instalado no Ollama."; }
  /** @type {SuggestEngine} */
  const claude = {
    id: "claude", label: "Claude (envia o texto para fora)", where: "remote", available: Boolean(claudeOk), readsImages: false,
    models: CLAUDE_MODELS.flatMap((id) => catalog.claude.models.filter((m) => m.id === id)).map((m) => ({ id: m.id, label: m.name, note: m.desc })),
  };
  if (!claude.available) claude.reason = "O Claude Code nao foi encontrado ou nao esta conectado neste computador.";
  const soon = SOON.map((id) => /** @type {SuggestEngine} */ ({
    id, label: /** @type {any} */ (catalog)[id]?.name || id, where: "remote", available: false, reason: "Em breve.", models: [], readsImages: false, soon: true,
  }));
  return [ollama, claude, ...soon];
}

module.exports = { listEngines };
