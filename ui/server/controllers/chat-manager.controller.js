// @ts-check
// Chat manager API: which chats sit in which project, a destination suggestion, and moving chats between projects.
// The same code as tools/chats.js (tools/lib/chat-manager); here the database follows through the web server.
//   GET  /api/chat-manager/projects                              -> [{ slug, count }]
//   GET  /api/chat-manager/chats?project=&q=&limit=&offset=      -> page of chats
//   GET  /api/chat-manager/suggestions?project=&limit=           -> only chats with a clear better destination
//   POST /api/chat-manager/move {from, to, files:[...]}          -> per-file result
const { send, readJsonBody, getProjects } = require("../config");
const svc = require("../services/chat/conversation.service");
const { listProjects, listChats } = require("../../../tools/lib/chat-manager/inventory");
const { createSuggester } = require("../../../tools/lib/chat-manager/suggest");
const { moveChat, MoveError } = require("../../../tools/lib/chat-manager/move");

const MAX_MOVE = 200;
const clampInt = (/** @type {string|null} */ raw, /** @type {number} */ fallback, /** @type {number} */ max) => {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.floor(n)) : fallback;
};

/** @param {string|null} slug */
const knownProject = (slug) => !!slug && listProjects(getProjects()).includes(slug);

async function apiProjects({ res }) {
  const dir = getProjects();
  return send(res, 200, { projects: listProjects(dir).map((slug) => ({ slug, count: listChats(dir, slug).length })) });
}

async function apiChats({ res, url }) {
  const project = url.searchParams.get("project");
  if (!knownProject(project)) return send(res, 404, { error: "projeto não encontrado" });
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const limit = clampInt(url.searchParams.get("limit"), 100, 500) || 100;
  const offset = clampInt(url.searchParams.get("offset"), 0, 100000);
  const all = listChats(getProjects(), /** @type {string} */ (project))
    .filter((c) => !q || c.title.toLowerCase().includes(q) || c.file.toLowerCase().includes(q));
  return send(res, 200, { total: all.length, chats: all.slice(offset, offset + limit) });
}

async function apiSuggestions({ res, url }) {
  const project = url.searchParams.get("project");
  if (!knownProject(project)) return send(res, 404, { error: "projeto não encontrado" });
  const limit = clampInt(url.searchParams.get("limit"), 100, 500) || 100;
  const dir = getProjects();
  const suggester = createSuggester(dir);
  const out = [];
  for (const chat of listChats(dir, /** @type {string} */ (project))) {
    const s = suggester.suggest(/** @type {string} */ (project), chat.file, chat.title);
    if (s.suggested) out.push({ ...chat, suggested: s.suggested, current: s.current, ranked: s.ranked });
    if (out.length >= limit) break;
  }
  return send(res, 200, { total: out.length, chats: out });
}

async function apiMove({ req, res }) {
  /** @type {any} */ let body;
  try { body = await readJsonBody(req); } catch { return send(res, 400, { error: "JSON inválido" }); }
  const { from, to, files } = body || {};
  if (!knownProject(from) || !knownProject(to)) return send(res, 404, { error: "projeto não encontrado" });
  if (!Array.isArray(files) || !files.length || files.length > MAX_MOVE) return send(res, 400, { error: `informe de 1 a ${MAX_MOVE} arquivos` });
  const repo = svc.getStore();
  const results = files.map((file) => {
    try {
      return { file, ok: true, ...moveChat({ projectsDir: getProjects(), from, to, file: String(file), repo }) };
    } catch (error) {
      if (error instanceof MoveError || /já tem uma conversa/.test(String(/** @type {any} */ (error).message))) {
        return { file, ok: false, error: /** @type {any} */ (error).message };
      }
      throw error;
    }
  });
  return send(res, 200, { moved: results.filter((r) => r.ok).length, results });
}

const chatManagerRoutes = [
  { method: "GET", path: "/api/chat-manager/projects", handler: apiProjects },
  { method: "GET", path: "/api/chat-manager/chats", handler: apiChats },
  { method: "GET", path: "/api/chat-manager/suggestions", handler: apiSuggestions },
  { method: "POST", path: "/api/chat-manager/move", handler: apiMove },
];

module.exports = { chatManagerRoutes };
