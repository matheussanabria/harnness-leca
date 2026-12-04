// @ts-check
// Memory of one agent (EP-33.04): "agent in project" lives in projects/<slug>/agents/<id>/memory/, the "craft"
// that follows the agent across projects in global/agents/<id>/memory/. Same item contract, dedupe, index and
// secret refusal as the project memory. A folder holding only memory/ is not an agent (layers/scan needs AGENT.md).
const fs = require("fs");
const path = require("path");
const { ROOT } = require("../root");
const { getDaiPath } = require("../dai");
const { resolveLayers } = require("../layers/resolve");
const { validate, hashOf } = require("./item");
const { inspectSecrets } = require("./guard");
const { saveItem, listItems } = require("./store");
const { render } = require("./index");

const AGENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG = /^[A-Za-z0-9_][A-Za-z0-9_-]*$/;

/** Expected refusal; `code` follows the memory CLI (2 refused, 3 secret). */
class AgentMemoryError extends Error {
  /** @param {string} message @param {number} [code] */
  constructor(message, code = 2) {
    super(message);
    this.code = code;
  }
}

/** @param {{ daiPath?: string|null }} o */
const daiOf = (o) => (o.daiPath === undefined ? getDaiPath() : o.daiPath);

/**
 * The agent as the project sees it. Throws when the ids are unsafe or unknown.
 * @param {string} slug @param {string} agentId @param {{ daiPath?: string|null }} [o]
 */
function findAgent(slug, agentId, o = {}) {
  if (!SLUG.test(String(slug)) || !fs.existsSync(path.join(ROOT, "projects", slug))) throw new AgentMemoryError(`projeto não encontrado: ${slug}`);
  if (!AGENT_ID.test(String(agentId))) throw new AgentMemoryError("id de agente inválido");
  const found = resolveLayers(slug, { daiPath: daiOf(o) }).items.find((i) => i.kind === "agent" && i.id === agentId);
  if (!found) throw new AgentMemoryError(`agente desconhecido: ${agentId}`);
  return found;
}

const projectMemoryDir = (slug, agentId) => path.join(ROOT, "projects", slug, "agents", agentId, "memory");
const craftMemoryDir = (agentId) => path.join(ROOT, "global", "agents", agentId, "memory");

/** @param {string} description @param {string} body */
function refuseSecrets(description, body) {
  const secrets = inspectSecrets(description, body);
  if (secrets.length) throw new AgentMemoryError(`segredo recusado: ${secrets.join(", ")}`, 3);
}

/** Contract checks that keep name and type from escaping the memory folder. Why/How are not required here. */
function refuseInvalid(item) {
  const today = new Date().toISOString().slice(0, 10);
  const meta = { ...item, created: today, updated: today, source: "check", hash: hashOf(item.description, item.body || "") };
  // the item reader treats " #" in the frontmatter as a comment: such a description would be lost on read
  if (/\s#/.test(item.description)) throw new AgentMemoryError("a descrição não pode ter # depois de espaço");
  const errors = validate(meta, item.body || "").filter((e) => e.campo !== "body");
  if (errors.length) throw new AgentMemoryError(errors.map((e) => e.mensagem).join("; "));
}

/** Saves into one agent memory folder and rebuilds the memory.md beside it. */
function writeItem(memoryDir, title, item, options = {}) {
  refuseInvalid(item);
  refuseSecrets(item.description, item.body || "");
  const result = saveItem(memoryDir, item, options);
  if (result.status === "recusado") throw new AgentMemoryError(result.reason);
  const index = render(listItems(memoryDir).valid, { scopeTitle: title });
  fs.writeFileSync(path.join(path.dirname(memoryDir), "memory.md"), index.content, "utf8");
  return result;
}

/** @param {{ slug: string, agentId: string, item: any, options?: any, daiPath?: string|null }} p */
function saveAgentMemory({ slug, agentId, item, options, daiPath }) {
  findAgent(slug, agentId, { daiPath });
  return writeItem(projectMemoryDir(slug, agentId), `Memória de ${agentId} em ${slug}`, item, options);
}

/** Only the given project and the agent craft are ever read. A project agent has no craft. */
function recallAgentMemory({ slug, agentId, daiPath }) {
  const agent = findAgent(slug, agentId, { daiPath });
  const read = (dir) => listItems(dir).valid.map((v) => ({ ...v.item.meta, body: v.item.body }));
  return {
    agent,
    project: read(projectMemoryDir(slug, agentId)),
    craft: agent.layer === "project" ? [] : read(craftMemoryDir(agentId)),
  };
}

module.exports = {
  AgentMemoryError, AGENT_ID, SLUG, findAgent, projectMemoryDir, craftMemoryDir,
  refuseSecrets, refuseInvalid, writeItem, saveAgentMemory, recallAgentMemory,
};
