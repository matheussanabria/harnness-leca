// @ts-check
// Agents of a project and their Memory tab (EP-33.04/05). A lesson is decided one at a time, by a person.
const fs = require("fs");
const path = require("path");
const { slugs, send, readJsonBody } = require("../config");
const { getDaiPath } = require("../../../tools/lib/dai");
const { resolveLayers } = require("../../../tools/lib/layers/resolve");
const scope = require("../../../tools/lib/memory/agent-scope");
const lessons = require("../../../tools/lib/memory/lessons");
const { searchMemory, rebuildIndex } = require("../../../tools/lib/memory/search");
const essentials = require("../../../tools/lib/memory/essential");

/** Name, description and skills as the manifest.yaml beside AGENT.md declares them; nothing is copied. */
function manifestOf(agentFile) {
  let text = "";
  try { text = fs.readFileSync(path.join(path.dirname(agentFile), "manifest.yaml"), "utf8"); } catch { return { name: "", skills: [] }; }
  // folded block: description: > followed by lines indented four spaces
  const folded = text.match(/^ {2}description:\s*>-?[ \t]*\r?\n((?: {4}[^\r\n]*\r?\n)+)/m);
  const description = folded ? folded[1].split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(" ") : "";
  const name = (text.match(/^ {2}name:\s*"?([^"\r\n]+)"?/m) || [])[1] || "";
  const block = text.match(/^ {4}skills:[^\r\n]*\r?\n((?: {6}- [^\r\n]*\r?\n?)+)/m);
  const skills = block ? block[1].split(/\r?\n/).map((l) => l.replace(/^\s*-\s*/, "").replace(/["']/g, "").trim()).filter(Boolean) : [];
  return { name: name.trim(), skills, ...(description && { description }) };
}

const describe = (agent) => ({ id: agent.id, layer: agent.layer, description: agent.description, ...manifestOf(agent.file) });

/** Runs `work`, turning expected refusals into 400 and keeping unexpected errors generic. */
function reply(res, work, code = 200) {
  try {
    return send(res, code, work());
  } catch (err) {
    if (err instanceof scope.AgentMemoryError) return send(res, 400, { error: err.message });
    console.error("[agent-memory]", err);
    return send(res, 500, { error: "não foi possível concluir" });
  }
}

const guard = (res, slug) => (slugs().includes(slug) ? true : (send(res, 404, { error: "projeto não encontrado" }), false));

function apiAgentsList({ res, params: [slug] }) {
  if (!guard(res, slug)) return;
  return reply(res, () => ({
    agents: resolveLayers(slug, { daiPath: getDaiPath() }).items.filter((i) => i.kind === "agent" && scope.AGENT_ID.test(i.id)).map(describe),
  }));
}

function apiAgentMemory({ res, params: [slug, agentId] }) {
  if (!guard(res, slug)) return;
  return reply(res, () => {
    const { agent, project, craft } = scope.recallAgentMemory({ slug, agentId });
    return { agent: describe(agent), project, craft, lessons: agent.layer === "project" ? [] : lessons.listLessons(agentId) };
  });
}

/** @param {any} req @param {any} res */
async function bodyOf(req, res) {
  try {
    return (await readJsonBody(req)) || {};
  } catch {
    send(res, 400, { error: "JSON inválido" });
    return null;
  }
}

const text = (v) => (typeof v === "string" ? v : undefined);

async function apiLessonPropose({ req, res, params: [slug, agentId] }) {
  if (!guard(res, slug)) return;
  const body = await bodyOf(req, res);
  if (!body) return;
  return reply(res, () => lessons.proposeLesson({
    slug, agentId, name: text(body.name) || "", description: text(body.description) || "", body: text(body.body) || "",
  }), 201);
}

async function apiLessonDecide({ req, res, params: [slug, agentId, id] }) {
  if (!guard(res, slug)) return;
  const body = await bodyOf(req, res);
  if (!body) return;
  if (!["approve", "reject"].includes(body.decision)) return send(res, 400, { error: "decision deve ser approve ou reject" });
  return reply(res, () => {
    if (scope.findAgent(slug, agentId).layer === "project") throw new scope.AgentMemoryError("agente de projeto não tem ofício");
    return body.decision === "reject"
      ? lessons.rejectLesson({ agentId, id })
      : lessons.approveLesson({ agentId, id, description: text(body.description), body: text(body.body) });
  });
}

const searchView = (slug, agentId, query) => ({
  ...searchMemory({ slug, agentId, query }),
  essential: { used: essentials.countEssential(slug, agentId), cap: essentials.ESSENTIAL_CAP },
});

function apiMemorySearch({ req, res, params: [slug, agentId] }) {
  if (!guard(res, slug)) return;
  const query = (new URL(req.url, "http://local").searchParams.get("q") || "").slice(0, 200);
  return reply(res, () => searchView(slug, agentId, query));
}

async function apiMemoryEssential({ req, res, params: [slug, agentId] }) {
  if (!guard(res, slug)) return;
  const body = await bodyOf(req, res);
  if (!body) return;
  if (typeof body.essential !== "boolean") return send(res, 400, { error: "essential deve ser true ou false" });
  return reply(res, () => essentials.setEssential({
    slug, agentId, layer: text(body.layer) || "", name: text(body.name) || "", essential: body.essential,
  }));
}

function apiMemoryReindex({ res, params: [slug, agentId] }) {
  if (!guard(res, slug)) return;
  return reply(res, () => rebuildIndex({ slug, agentId }));
}

module.exports = { apiAgentsList, apiAgentMemory, apiLessonPropose, apiLessonDecide, apiMemorySearch, apiMemoryEssential, apiMemoryReindex };
