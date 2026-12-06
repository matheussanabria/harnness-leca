// @ts-check
// "Essential" mark (EP-33.19 RF5/RF6). It lives in the item file, only on craft and agent-in-project memory,
// and only a person sets it (the UI); no CLI command writes it.
const fs = require("fs");
const path = require("path");
const { ROOT } = require("../root");
const scope = require("./agent-scope");
const { listItems } = require("./store");
const { serializeItem } = require("./item");

const ESSENTIAL_CAP = 10;

const essentialsIn = (dir) => listItems(dir).valid.filter((v) => v.item.meta.essential).length;

/** Craft goes to every project, so marking it must fit in the fullest one. */
function fullestProject(agentId) {
  const root = path.join(ROOT, "projects");
  const slugs = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()) : [];
  return Math.max(0, ...slugs.map((e) => essentialsIn(scope.projectMemoryDir(e.name, agentId))));
}

/** Essentials this agent would take into a conversation of this project. */
const countEssential = (slug, agentId) => essentialsIn(scope.craftMemoryDir(agentId)) + essentialsIn(scope.projectMemoryDir(slug, agentId));

/** @param {{ slug: string, agentId: string, layer: string, name: string, essential: boolean, daiPath?: string|null }} p */
function setEssential({ slug, agentId, layer, name, essential, daiPath }) {
  const agent = scope.findAgent(slug, agentId, { daiPath });
  if (layer !== "agent" && !(layer === "craft" && agent.layer !== "project")) {
    throw new scope.AgentMemoryError("só o ofício e a memória do agente no projeto podem ser essenciais");
  }
  const dir = layer === "craft" ? scope.craftMemoryDir(agentId) : scope.projectMemoryDir(slug, agentId);
  const found = listItems(dir).valid.find((v) => v.item.meta.name === name);
  if (!found) throw new scope.AgentMemoryError("item de memória não encontrado");
  if (essential && !found.item.meta.essential) {
    const used = layer === "craft" ? essentialsIn(dir) + fullestProject(agentId) : countEssential(slug, agentId);
    if (used >= ESSENTIAL_CAP) throw new scope.AgentMemoryError(`limite de ${ESSENTIAL_CAP} essenciais; desmarque um antes`);
  }
  fs.writeFileSync(`${found.file}.tmp`, serializeItem({ ...found.item.meta, essential }, found.item.body), "utf8");
  fs.renameSync(`${found.file}.tmp`, found.file);
  return { name, essential, used: countEssential(slug, agentId), cap: ESSENTIAL_CAP };
}

module.exports = { ESSENTIAL_CAP, countEssential, setEssential };
