// Reads the `flow@1` payload of a stored board. Lenient on purpose: a flow with rule violations (a cycle in an
// executable flow, a dangling edge) must still open so the person can fix it; only a foreign shape is refused.
import type { FlowData, FlowEdge, FlowNode, FlowPurpose } from "./types.ts";
import { FLOW_SCHEMA } from "./types.ts";

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function readNode(raw: unknown): FlowNode | null {
  if (!isObject(raw) || typeof raw.id !== "string" || typeof raw.type !== "string") return null;
  const params: Record<string, string> = {};
  if (isObject(raw.params)) {
    for (const [key, value] of Object.entries(raw.params)) if (typeof value === "string") params[key] = value;
  }
  const node: FlowNode = { id: raw.id, type: raw.type, label: typeof raw.label === "string" ? raw.label : "", params };
  if (typeof raw.group === "string" && raw.group) node.group = raw.group;
  return node;
}

function readEdge(raw: unknown): FlowEdge | null {
  if (!isObject(raw) || typeof raw.id !== "string" || typeof raw.from !== "string" || typeof raw.to !== "string") {
    return null;
  }
  const edge: FlowEdge = { id: raw.id, from: raw.from, to: raw.to };
  if (typeof raw.fromPort === "string") edge.fromPort = raw.fromPort;
  if (typeof raw.toPort === "string") edge.toPort = raw.toPort;
  return edge;
}

const isFinitePair = (value: unknown): value is { x: number; y: number } =>
  isObject(value) && Number.isFinite(value.x) && Number.isFinite(value.y);

export function readFlowData(raw: unknown): FlowData | null {
  if (!isObject(raw) || raw.schema !== FLOW_SCHEMA || !isObject(raw.graph)) return null;
  const { nodes, edges } = raw.graph;
  if (!Array.isArray(nodes) || !Array.isArray(edges)) return null;
  const flowNodes = nodes.map(readNode).filter((node): node is FlowNode => node !== null);
  const flowEdges = edges.map(readEdge).filter((edge): edge is FlowEdge => edge !== null);
  const purpose: FlowPurpose = raw.purpose === "executable" ? "executable" : "doc";
  const layout = isObject(raw.layout) ? raw.layout : {};
  const positions: FlowData["layout"]["positions"] = {};
  if (isObject(layout.positions)) {
    for (const [id, at] of Object.entries(layout.positions)) if (isFinitePair(at)) positions[id] = { x: at.x, y: at.y };
  }
  const viewport = layout.viewport;
  const data: FlowData = {
    schema: FLOW_SCHEMA,
    purpose,
    graph: { nodes: flowNodes, edges: flowEdges },
    layout: { positions },
  };
  if (isFinitePair(viewport) && Number.isFinite((viewport as { zoom?: unknown }).zoom)) {
    const { x, y, zoom } = viewport as { x: number; y: number; zoom: number };
    data.layout.viewport = { x, y, zoom };
  }
  return data;
}
