// @ts-check
// Lesson queue (EP-33.05): a lesson is proposed by an agent inside a project and stays pending in
// global/agents/<id>/lessons/ until a person approves that exact text, one lesson at a time. Only approval
// writes to the craft memory. There is no bulk decision and the CLI offers no approve command.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ROOT } = require("../root");
const scope = require("./agent-scope");
const { listItems } = require("./store");

const { AgentMemoryError, AGENT_ID } = scope;
const LESSON_ID = /^[0-9a-f]{12}$/;

const lessonsDir = (agentId) => path.join(ROOT, "global", "agents", agentId, "lessons");

/** @param {any} lesson */
function store(lesson) {
  const dir = lessonsDir(lesson.agentId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${lesson.id}.json`);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(lesson, null, 2), "utf8");
  fs.renameSync(`${file}.tmp`, file);
  return lesson;
}

/** True when the text names the source project; it is a warning, the person decides. */
const namesProject = (lesson, text) => text.toLowerCase().includes(lesson.project.toLowerCase());
const withWarning = (l) => ({ ...l, warnsProjectName: namesProject(l, `${l.description}\n${l.body}`) });

/** @param {{ slug: string, agentId: string, name: string, description: string, body?: string, daiPath?: string|null }} p */
function proposeLesson({ slug, agentId, name, description, body = "", daiPath }) {
  const agent = scope.findAgent(slug, agentId, { daiPath });
  if (agent.layer === "project") throw new AgentMemoryError("agente de projeto não tem ofício");
  scope.refuseInvalid({ name, description, type: "reference", body });
  scope.refuseSecrets(description, body);
  const id = crypto.randomBytes(6).toString("hex");
  const lesson = { id, agentId, project: slug, name, description, body, status: "pending", proposedAt: new Date().toISOString() };
  return withWarning(store(lesson));
}

/** Every lesson of the agent, newest first. Unreadable files are skipped. */
function listLessons(agentId) {
  if (!AGENT_ID.test(String(agentId))) throw new AgentMemoryError("id de agente inválido");
  let files = [];
  try { files = fs.readdirSync(lessonsDir(agentId)).filter((f) => f.endsWith(".json")); } catch { return []; }
  const lessons = files.flatMap((f) => {
    try { return [JSON.parse(fs.readFileSync(path.join(lessonsDir(agentId), f), "utf8"))]; } catch { return []; }
  });
  const craft = new Map(listItems(scope.craftMemoryDir(agentId)).valid.map((v) => [v.item.meta.name, v.item.meta.description]));
  return lessons.sort((a, b) => b.proposedAt.localeCompare(a.proposedAt))
    .map((l) => ({ ...withWarning(l), ...(l.status === "pending" && craft.has(l.name) && { replaces: craft.get(l.name) }) }));
}

function pendingLesson(agentId, id) {
  if (!LESSON_ID.test(String(id))) throw new AgentMemoryError("id de lição inválido");
  const found = listLessons(agentId).find((l) => l.id === id);
  if (!found) throw new AgentMemoryError("lição não encontrada");
  if (found.status !== "pending") throw new AgentMemoryError("lição já decidida");
  const { warnsProjectName, replaces, ...lesson } = found;
  return lesson;
}

/**
 * Approves one lesson. `description` and `body` are the text the person saw (and may have edited).
 * @param {{ agentId: string, id: string, description?: string, body?: string }} p
 */
function approveLesson({ agentId, id, description, body }) {
  const lesson = pendingLesson(agentId, id);
  const text = { description: description ?? lesson.description, body: body ?? lesson.body };
  scope.writeItem(scope.craftMemoryDir(agentId), `Ofício de ${agentId}`, {
    name: lesson.name, type: "reference", source: `lesson:${lesson.id}`, ...text,
  }, { forceNew: true }); // the person saw this exact text: a similar older lesson must not block it
  return store({ ...lesson, status: "approved", approved: text, decidedAt: new Date().toISOString() });
}

/** @param {{ agentId: string, id: string }} p */
function rejectLesson({ agentId, id }) {
  return store({ ...pendingLesson(agentId, id), status: "rejected", decidedAt: new Date().toISOString() });
}

module.exports = { proposeLesson, listLessons, approveLesson, rejectLesson };
