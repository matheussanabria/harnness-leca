// Pure, immutable editing commands over a `FlowData`. A command that cannot apply returns the same reference, so the
// history (which ignores identical references) never records a no-op. `connect` explains refusals via `canConnect`.
import { wouldCloseCycle } from "./cycles.ts";
import { isNodeType, resolvePort } from "./nodeTypes.ts";
import type { FlowData, FlowEdge, FlowNode, FlowPosition, FlowPurpose } from "./types.ts";
import { FLOW_SCHEMA, MAX_EDGES, MAX_GROUP, MAX_LABEL, MAX_NODES, MAX_PARAM_KEY, MAX_PARAM_VALUE } from "./types.ts";

export function createFlow(purpose: FlowPurpose = "doc"): FlowData {
  return { schema: FLOW_SCHEMA, purpose, graph: { nodes: [], edges: [] }, layout: { positions: {} } };
}

/** Applies `change` to one node; when the node is missing or `change` returns it untouched, the same doc comes back. */
function mapNode(doc: FlowData, id: string, change: (node: FlowNode) => FlowNode): FlowData {
  const current = doc.graph.nodes.find((node) => node.id === id);
  if (!current) return doc;
  const changed = change(current);
  if (changed === current) return doc;
  return { ...doc, graph: { ...doc.graph, nodes: doc.graph.nodes.map((node) => (node.id === id ? changed : node)) } };
}

export function addNode(doc: FlowData, id: string, type: string, at: FlowPosition, label = ""): FlowData {
  if (!isNodeType(type) || doc.graph.nodes.length >= MAX_NODES) return doc;
  if (doc.graph.nodes.some((node) => node.id === id)) return doc;
  const node: FlowNode = { id, type, label: label.slice(0, MAX_LABEL), params: {} };
  return {
    ...doc,
    graph: { ...doc.graph, nodes: [...doc.graph.nodes, node] },
    layout: { ...doc.layout, positions: { ...doc.layout.positions, [id]: { x: at.x, y: at.y } } },
  };
}

export const renameNode = (doc: FlowData, id: string, label: string): FlowData =>
  mapNode(doc, id, (node) =>
    node.label === label.slice(0, MAX_LABEL) ? node : { ...node, label: label.slice(0, MAX_LABEL) },
  );

/** Sets `key` to `value`; an empty value removes the key. */
export function setParam(doc: FlowData, id: string, key: string, value: string): FlowData {
  if (!key || key.length > MAX_PARAM_KEY || value.length > MAX_PARAM_VALUE) return doc;
  return mapNode(doc, id, (node) => {
    if (node.params[key] === (value || undefined)) return node;
    const params = { ...node.params, [key]: value };
    if (!value) delete params[key];
    return { ...node, params };
  });
}

export function moveNode(doc: FlowData, id: string, to: FlowPosition): FlowData {
  const current = doc.layout.positions[id];
  if (!doc.graph.nodes.some((node) => node.id === id) || (current?.x === to.x && current?.y === to.y)) return doc;
  return { ...doc, layout: { ...doc.layout, positions: { ...doc.layout.positions, [id]: { x: to.x, y: to.y } } } };
}

export function setPurpose(doc: FlowData, purpose: FlowPurpose): FlowData {
  return doc.purpose === purpose ? doc : { ...doc, purpose };
}

export type ConnectCheck = { ok: true } | { ok: false; reason: string };

/** Whether `from -> to` may be added, with the reason in Portuguese when it may not (shown by the editor). */
export function canConnect(doc: FlowData, from: string, to: string, fromPort?: string, toPort?: string): ConnectCheck {
  const source = doc.graph.nodes.find((node) => node.id === from);
  const target = doc.graph.nodes.find((node) => node.id === to);
  if (!source || !target) return { ok: false, reason: "O nó de origem ou de destino não existe." };
  if (from === to) return { ok: false, reason: "Um nó não pode ligar a ele mesmo." };
  const outPort = resolvePort(source.type, "from", fromPort);
  const inPort = resolvePort(target.type, "to", toPort);
  if (outPort === null) return { ok: false, reason: "O nó de origem não tem essa porta de saída." };
  if (inPort === null) return { ok: false, reason: "O nó de destino não tem essa porta de entrada." };
  if (doc.graph.edges.length >= MAX_EDGES) return { ok: false, reason: "Limite de ligações atingido." };
  const duplicate = doc.graph.edges.some(
    (edge) =>
      edge.from === from &&
      edge.to === to &&
      resolvePort(source.type, "from", edge.fromPort) === outPort &&
      resolvePort(target.type, "to", edge.toPort) === inPort,
  );
  if (duplicate) return { ok: false, reason: "Essas portas já estão ligadas." };
  if (doc.purpose === "executable" && wouldCloseCycle(doc.graph, from, to)) {
    return { ok: false, reason: "Um fluxo executável não pode ter ciclos." };
  }
  return { ok: true };
}

export function connect(
  doc: FlowData,
  edgeId: string,
  from: string,
  to: string,
  fromPort?: string,
  toPort?: string,
): FlowData {
  if (doc.graph.edges.some((edge) => edge.id === edgeId) || !canConnect(doc, from, to, fromPort, toPort).ok) return doc;
  const edge: FlowEdge = { id: edgeId, from, to, ...(fromPort ? { fromPort } : {}), ...(toPort ? { toPort } : {}) };
  return { ...doc, graph: { ...doc.graph, edges: [...doc.graph.edges, edge] } };
}

export function deleteEdge(doc: FlowData, edgeId: string): FlowData {
  if (!doc.graph.edges.some((edge) => edge.id === edgeId)) return doc;
  return { ...doc, graph: { ...doc.graph, edges: doc.graph.edges.filter((edge) => edge.id !== edgeId) } };
}

/** Removes the node, every edge attached to it (no dangling edges) and its position. */
export function deleteNode(doc: FlowData, id: string): FlowData {
  if (!doc.graph.nodes.some((node) => node.id === id)) return doc;
  const { [id]: _gone, ...positions } = doc.layout.positions;
  return {
    ...doc,
    graph: {
      nodes: doc.graph.nodes.filter((node) => node.id !== id),
      edges: doc.graph.edges.filter((edge) => edge.from !== id && edge.to !== id),
    },
    layout: { ...doc.layout, positions },
  };
}

/** Tags the listed nodes with a group name; an empty name removes the group. Unknown ids are ignored. */
export function setGroup(doc: FlowData, ids: string[], group: string): FlowData {
  const name = group.trim().slice(0, MAX_GROUP);
  const wanted = new Set(ids);
  let changed = false;
  const nodes = doc.graph.nodes.map((node) => {
    if (!wanted.has(node.id) || (node.group ?? "") === name) return node;
    changed = true;
    const { group: _old, ...rest } = node;
    return name ? { ...rest, group: name } : rest;
  });
  return changed ? { ...doc, graph: { ...doc.graph, nodes } } : doc;
}

/** Ctrl+D: copies label, type, params and group to `newId`, offset by 30 units. Edges are not copied. */
export function duplicateNode(doc: FlowData, id: string, newId: string): FlowData {
  const source = doc.graph.nodes.find((node) => node.id === id);
  const at = doc.layout.positions[id];
  if (!source || !at || doc.graph.nodes.length >= MAX_NODES || doc.graph.nodes.some((node) => node.id === newId))
    return doc;
  const copy: FlowNode = { ...source, id: newId, params: { ...source.params } };
  return {
    ...doc,
    graph: { ...doc.graph, nodes: [...doc.graph.nodes, copy] },
    layout: { ...doc.layout, positions: { ...doc.layout.positions, [newId]: { x: at.x + 30, y: at.y + 30 } } },
  };
}

/** Changes the node type; edges whose port no longer exists on the new type are dropped with it. */
export function setNodeType(doc: FlowData, id: string, type: string): FlowData {
  const node = doc.graph.nodes.find((item) => item.id === id);
  if (!node || node.type === type || !isNodeType(type)) return doc;
  const nodes = doc.graph.nodes.map((item) => (item.id === id ? { ...item, type } : item));
  const typeOf = new Map(nodes.map((item) => [item.id, item.type]));
  const edges = doc.graph.edges.filter(
    (edge) =>
      resolvePort(typeOf.get(edge.from) ?? "", "from", edge.fromPort) !== null &&
      resolvePort(typeOf.get(edge.to) ?? "", "to", edge.toPort) !== null,
  );
  return { ...doc, graph: { nodes, edges } };
}

/**
 * Replaces the positions of the listed nodes in one step (the automatic layout is a single undo). Unknown ids are
 * ignored and nodes not listed keep their position; the same reference comes back when nothing moves.
 */
export function setPositions(doc: FlowData, positions: Readonly<Record<string, FlowPosition>>): FlowData {
  const known = new Set(doc.graph.nodes.map((node) => node.id));
  const next = { ...doc.layout.positions };
  let changed = false;
  for (const [id, at] of Object.entries(positions)) {
    const current = next[id];
    if (!known.has(id) || (current?.x === at.x && current?.y === at.y)) continue;
    next[id] = { x: at.x, y: at.y };
    changed = true;
  }
  return changed ? { ...doc, layout: { ...doc.layout, positions: next } } : doc;
}
