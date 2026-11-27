// What the chat sees of a flow and what the person reviews (EP-21.10). Pure. A valid answer becomes a list of changes
// to accept or discard; an invalid one is sent back once with the list of problems, as in the Mermaid chat (21.05).
import { applyFlowBlocks, type FlowBlock } from "./chatBlocks.ts";
import { NODE_TYPES } from "./nodeTypes.ts";
import type { FlowMark, FlowMarks } from "./toSvg.ts";
import type { FlowData, FlowEdge } from "./types.ts";
import { validateFlow } from "./validate.ts";

const OUTLINE_CAP = 8000;
const PORT_WORDS: Record<string, string> = { yes: "sim", no: "não" };

/** The semantic graph only (ids, types, labels, edges): positions never reach the model. */
export function flowOutline(data: FlowData): string {
  const purpose = data.purpose === "executable" ? "executável (não pode ter ciclos)" : "documentação";
  const nodes = data.graph.nodes.map((n) => `- ${n.id} (${n.type}): ${n.label || NODE_TYPES[n.type]?.label || ""}`);
  const edges = data.graph.edges.map(
    (e) => `- ${e.from} -> ${e.to}${e.fromPort && PORT_WORDS[e.fromPort] ? ` [${PORT_WORDS[e.fromPort]}]` : ""}`,
  );
  const text = [
    `Finalidade: ${purpose}`,
    "Nós:",
    ...(nodes.length ? nodes : ["(nenhum)"]),
    "Ligações:",
    ...(edges.length ? edges : ["(nenhuma)"]),
  ].join("\n");
  return text.length > OUTLINE_CAP ? `${text.slice(0, OUTLINE_CAP)}\n(fluxo truncado para o chat)` : text;
}

export type ChangeKind = "add" | "change" | "remove";
export interface FlowChange {
  kind: ChangeKind;
  what: "node" | "edge";
  text: string;
}

const nodeName = (data: FlowData, id: string): string => {
  const node = data.graph.nodes.find((n) => n.id === id);
  return node?.label || (node ? NODE_TYPES[node.type]?.label : "") || id;
};
const edgeKey = (e: FlowEdge): string => `${e.from}>${e.to}>${e.fromPort ?? ""}`;
const edgeText = (data: FlowData, e: FlowEdge): string =>
  `${nodeName(data, e.from)} -> ${nodeName(data, e.to)}${e.fromPort && PORT_WORDS[e.fromPort] ? ` (${PORT_WORDS[e.fromPort]})` : ""}`;

export function flowChanges(before: FlowData, after: FlowData): FlowChange[] {
  const changes: FlowChange[] = [];
  const old = new Map(before.graph.nodes.map((n) => [n.id, n]));
  const now = new Set(after.graph.nodes.map((n) => n.id));
  for (const node of after.graph.nodes) {
    const was = old.get(node.id);
    const kind = NODE_TYPES[node.type]?.label ?? node.type;
    if (!was) changes.push({ kind: "add", what: "node", text: `${nodeName(after, node.id)} (${kind})` });
    else if (was.label !== node.label || was.type !== node.type) {
      const from = `${nodeName(before, node.id)} (${NODE_TYPES[was.type]?.label ?? was.type})`;
      changes.push({ kind: "change", what: "node", text: `${from} passa a ${nodeName(after, node.id)} (${kind})` });
    }
  }
  for (const node of before.graph.nodes) {
    if (!now.has(node.id)) changes.push({ kind: "remove", what: "node", text: nodeName(before, node.id) });
  }
  const oldEdges = new Set(before.graph.edges.map(edgeKey));
  const newEdges = new Set(after.graph.edges.map(edgeKey));
  for (const e of after.graph.edges)
    if (!oldEdges.has(edgeKey(e))) changes.push({ kind: "add", what: "edge", text: edgeText(after, e) });
  for (const e of before.graph.edges)
    if (!newEdges.has(edgeKey(e))) changes.push({ kind: "remove", what: "edge", text: edgeText(before, e) });
  return changes;
}

/** What the "after" drawing highlights: new and changed nodes, and new edges. */
export function flowMarks(before: FlowData, after: FlowData): FlowMarks {
  const old = new Map(before.graph.nodes.map((n) => [n.id, n]));
  const nodes: Record<string, FlowMark> = {};
  for (const node of after.graph.nodes) {
    const was = old.get(node.id);
    if (!was) nodes[node.id] = "add";
    else if (was.label !== node.label || was.type !== node.type) nodes[node.id] = "change";
  }
  const oldEdges = new Set(before.graph.edges.map(edgeKey));
  const edges = new Set(after.graph.edges.filter((e) => !oldEdges.has(edgeKey(e))).map((e) => e.id));
  return { nodes, edges };
}

export type FlowPlan =
  | {
      status: "ready";
      after: FlowData;
      changes: FlowChange[];
      notes: string[];
      explanation: string;
      unchanged: boolean;
    }
  | { status: "invalid"; errors: string[]; blocks: FlowBlock[]; explanation: string };

export function planFlowReview(current: FlowData, blocks: FlowBlock[], explanation: string): FlowPlan {
  const applied = applyFlowBlocks(current, blocks);
  if (!applied.ok) return { status: "invalid", errors: applied.errors, blocks, explanation };
  const checked = validateFlow(applied.data);
  if (!checked.ok) return { status: "invalid", errors: checked.errors.map((e) => e.message), blocks, explanation };
  const changes = flowChanges(current, applied.data);
  return {
    status: "ready",
    after: applied.data,
    changes,
    notes: applied.notes,
    explanation,
    unchanged: changes.length === 0,
  };
}

const SENT_MAX = 4000;

/** The message the island sends by itself when an answer cannot be applied. */
export function flowRepairMessage(plan: Extract<FlowPlan, { status: "invalid" }>): string {
  const sent = plan.blocks.map((b) => `<flow mode="${b.mode}">\n${b.body}\n</flow>`).join("\n");
  return [
    "O fluxo que você enviou não pôde ser aplicado. Problemas:",
    ...plan.errors.slice(0, 10).map((e) => `- ${e}`),
    "Bloco enviado:",
    sent.length > SENT_MAX ? `${sent.slice(0, SENT_MAX)}\n…` : sent,
    'Corrija e responda de novo com um bloco <flow mode="merge|replace"> completo para o que foi pedido.',
  ].join("\n");
}
