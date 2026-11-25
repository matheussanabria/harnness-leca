// Deep validation of a `flow@1` document. The server only checks the shallow shape (canvas-kinds.js); the rules of
// the graph live here. Accepts `unknown` because the data comes from storage or from the chat.
import { findCycleNodes } from "./cycles.ts";
import { isNodeType, resolvePort } from "./nodeTypes.ts";
import type { FlowData, FlowEdge, FlowNode } from "./types.ts";
import { FLOW_SCHEMA, MAX_EDGES, MAX_NODES } from "./types.ts";

export type FlowErrorCode =
  | "schema"
  | "limit"
  | "duplicate-id"
  | "unknown-type"
  | "dangling-edge"
  | "invalid-port"
  | "cycle";

export interface FlowIssue {
  code: FlowErrorCode;
  message: string;
  /** Node or edge ids involved, so the UI can mark them. */
  ids: string[];
}

export type FlowValidation = { ok: true; errors: [] } | { ok: false; errors: FlowIssue[] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function duplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

function checkEdge(edge: FlowEdge, nodes: Map<string, FlowNode>): FlowIssue | null {
  const from = nodes.get(edge.from);
  const to = nodes.get(edge.to);
  if (!from || !to) {
    return { code: "dangling-edge", message: `A ligação ${edge.id} aponta para um nó que não existe.`, ids: [edge.id] };
  }
  if (resolvePort(from.type, "from", edge.fromPort) === null || resolvePort(to.type, "to", edge.toPort) === null) {
    return {
      code: "invalid-port",
      message: `A ligação ${edge.id} usa uma porta que o tipo do nó não tem.`,
      ids: [edge.id],
    };
  }
  return null;
}

export function validateFlow(data: unknown): FlowValidation {
  if (!isObject(data) || data.schema !== FLOW_SCHEMA || !isObject(data.graph)) {
    return { ok: false, errors: [{ code: "schema", message: "O documento não é um flow@1.", ids: [] }] };
  }
  const { nodes, edges } = data.graph as { nodes: unknown; edges: unknown };
  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    return { ok: false, errors: [{ code: "schema", message: "O grafo precisa de nós e ligações.", ids: [] }] };
  }
  if (nodes.length > MAX_NODES || edges.length > MAX_EDGES) {
    const message = `Limite excedido: no máximo ${MAX_NODES} nós e ${MAX_EDGES} ligações.`;
    return { ok: false, errors: [{ code: "limit", message, ids: [] }] };
  }

  const graph = { nodes: nodes as FlowNode[], edges: edges as FlowEdge[] };
  const errors: FlowIssue[] = [];
  const nodeDup = duplicates(graph.nodes.map((node) => node.id));
  const edgeDup = duplicates(graph.edges.map((edge) => edge.id));
  if (nodeDup.length || edgeDup.length) {
    errors.push({ code: "duplicate-id", message: "Há ids repetidos.", ids: [...nodeDup, ...edgeDup] });
  }
  for (const node of graph.nodes) {
    if (!isNodeType(node.type)) {
      errors.push({
        code: "unknown-type",
        message: `O nó ${node.id} tem um tipo desconhecido: ${node.type}.`,
        ids: [node.id],
      });
    }
  }
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  for (const edge of graph.edges) {
    const issue = checkEdge(edge, byId);
    if (issue) errors.push(issue);
  }
  if ((data as { purpose?: unknown }).purpose === "executable" && !errors.some((e) => e.code === "dangling-edge")) {
    const cycle = findCycleNodes(graph);
    if (cycle.length) {
      errors.push({ code: "cycle", message: "Um fluxo executável não pode ter ciclos.", ids: cycle });
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, errors: [] };
}

/** Narrowing helper for callers that already hold typed data. */
export const isValidFlow = (data: FlowData): boolean => validateFlow(data).ok;
