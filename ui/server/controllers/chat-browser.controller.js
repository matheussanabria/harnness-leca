// @ts-check
// EP-31.11: the per-project "Navegador" switch of the chat, stored as `navegador` in projects/<slug>/mcp.json.
const fs = require("fs");
const path = require("path");
const { slugs, send, readJsonBody, getProjects } = require("../config");
const { browserSetting } = require("../../../tools/lib/engines/claude-browser");
const { loadProjectConfig } = require("../../../tools/lib/project-mcp");
const { hostUrl } = require("../services/engine-host/protocol");

/** Any HTTP answer means the engine host is up. */
async function hostUp() {
  try {
    await fetch(`${hostUrl()}/health`, { signal: AbortSignal.timeout(1500) });
    return true;
  } catch {
    return false;
  }
}

/** @param {string} slug */
async function state(slug) {
  const dir = path.join(getProjects(), slug);
  let blocked = null;
  try {
    const cfg = loadProjectConfig(dir);
    if (cfg.restrito || cfg.modo !== "completo") blocked = "projeto em modo leitura ou restrito";
  } catch (error) {
    blocked = String((error && /** @type {any} */ (error).message) || error);
  }
  const setting = browserSetting(dir);
  return { enabled: Boolean(setting), agents: (setting && setting.agentes) || null, blocked, hostUp: await hostUp() };
}

/** Writes only the `navegador` key, keeping the rest of mcp.json. An unreadable file is never overwritten. */
function saveSwitch(/** @type {string} */ dir, /** @type {boolean} */ enabled) {
  const file = path.join(dir, "mcp.json");
  const cfg = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")) : {};
  if (enabled) cfg.navegador = cfg.navegador || true;
  else delete cfg.navegador;
  fs.writeFileSync(file, `${JSON.stringify(cfg, null, 2)}\n`);
}

async function apiChatBrowserGet({ res, params: [slug] }) {
  if (!slugs().includes(slug)) return send(res, 404, { error: "projeto não encontrado" });
  return send(res, 200, await state(slug));
}

async function apiChatBrowserSet({ req, res, params: [slug] }) {
  if (!slugs().includes(slug)) return send(res, 404, { error: "projeto não encontrado" });
  let body;
  try { body = await readJsonBody(req); } catch { return send(res, 400, { error: "JSON inválido" }); }
  if (typeof body.enabled !== "boolean") return send(res, 400, { error: "enabled (true ou false) é obrigatório" });
  try {
    saveSwitch(path.join(getProjects(), slug), body.enabled);
  } catch (error) {
    return send(res, 409, { error: `mcp.json não foi alterado: ${/** @type {any} */ (error).message}` });
  }
  return send(res, 200, await state(slug));
}

module.exports = { apiChatBrowserGet, apiChatBrowserSet, saveSwitch };
