// @ts-check
// Memory search (EP-33.19): global, project and, for an agent, its memory in that project and its craft.
// The files are read every time; the index only says which of them match.
const fs = require("fs");
const path = require("path");
const { ROOT } = require("../root");
const scope = require("./agent-scope");
const { listItems, resolveMemoryDir } = require("./store");
const index = require("../../../ui/server/db/memory-index");

/** The folders one search may read. Nothing of another project or agent is ever listed here. */
function layersOf({ slug, agentId, daiPath }) {
  if (!scope.SLUG.test(String(slug)) || !fs.existsSync(path.join(ROOT, "projects", slug))) {
    throw new scope.AgentMemoryError(`projeto não encontrado: ${slug}`);
  }
  const layers = [
    { layer: "global", key: "global", dir: resolveMemoryDir(ROOT, "global") },
    { layer: "project", key: `project:${slug}`, dir: resolveMemoryDir(ROOT, slug) },
  ];
  if (!agentId) return layers;
  const agent = scope.findAgent(slug, agentId, { daiPath });
  layers.push({ layer: "agent", key: `agent:${slug}:${agentId}`, dir: scope.projectMemoryDir(slug, agentId) });
  if (agent.layer !== "project") layers.push({ layer: "craft", key: `craft:${agentId}`, dir: scope.craftMemoryDir(agentId) });
  return layers;
}

const readLayer = ({ layer, key, dir }) => listItems(dir).valid.map(({ file, item }) => ({
  file, scope: key, layer, name: item.meta.name, description: item.meta.description, body: item.body,
  essential: item.meta.essential === true,
}));

/**
 * An empty query lists everything. When the index cannot be used, `available` is false and the list is not filtered.
 * @param {{ slug: string, agentId?: string, query?: string, daiPath?: string|null }} p
 */
function searchMemory({ slug, agentId, query = "", daiPath }) {
  const layers = layersOf({ slug, agentId, daiPath });
  const all = layers.flatMap(readLayer);
  const view = ({ file, scope: _scope, ...item }) => item;
  try {
    const files = index.matchFiles({ scopes: layers.map((l) => l.key), rows: all, query });
    if (!query.trim()) return { available: true, items: all.map(view) };
    const byFile = new Map(all.map((i) => [i.file, i]));
    return { available: true, items: files.flatMap((f) => (byFile.has(f) ? [view(byFile.get(f))] : [])) };
  } catch (error) {
    console.error("[memory-search]", error instanceof Error ? error.message : error);
    return { available: false, items: all.map(view) };
  }
}

/** Deletes and rebuilds the index for what this project and agent can see. */
function rebuildIndex(p) {
  try {
    index.removeIndex();
  } catch (error) {
    console.error("[memory-search]", error instanceof Error ? error.message : error);
    return { available: false, count: 0 };
  }
  const { available, items } = searchMemory({ ...p, query: "" });
  return { available, count: items.length };
}

module.exports = { layersOf, searchMemory, rebuildIndex };
