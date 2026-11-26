// Adapter between `flow@1` and the React Flow node/edge shapes. Structural types only: this file must not import
// `@xyflow/react`, so the model stays testable in plain Node. Anything React Flow has no slot for (params, group,
// purpose, viewport) rides in `data` and is restored by `fromReactFlow`.
import type { FlowData, FlowEdge, FlowNode } from "./types.ts";
import { FLOW_SCHEMA } from "./types.ts";

export interface RfNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: { label: string; params: Record<string, string>; group?: string };
}

export interface RfEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

const ORIGIN = { x: 0, y: 0 };

export function toReactFlow(doc: FlowData): { nodes: RfNode[]; edges: RfEdge[] } {
  const nodes = doc.graph.nodes.map((node): RfNode => {
    const data: RfNode["data"] = { label: node.label, params: { ...node.params } };
    if (node.group) data.group = node.group;
    return { id: node.id, type: node.type, position: { ...(doc.layout.positions[node.id] ?? ORIGIN) }, data };
  });
  const edges = doc.graph.edges.map(
    (edge): RfEdge => ({
      id: edge.id,
      source: edge.from,
      target: edge.to,
      ...(edge.fromPort ? { sourceHandle: edge.fromPort } : {}),
      ...(edge.toPort ? { targetHandle: edge.toPort } : {}),
    }),
  );
  return { nodes, edges };
}

/** Rebuilds the document from the React Flow state; `base` supplies purpose, schema and viewport. */
export function fromReactFlow(base: FlowData, nodes: RfNode[], edges: RfEdge[]): FlowData {
  const positions: FlowData["layout"]["positions"] = {};
  const flowNodes = nodes.map((node): FlowNode => {
    positions[node.id] = { x: node.position.x, y: node.position.y };
    const flow: FlowNode = { id: node.id, type: node.type, label: node.data.label, params: { ...node.data.params } };
    if (node.data.group) flow.group = node.data.group;
    return flow;
  });
  const flowEdges = edges.map(
    (edge): FlowEdge => ({
      id: edge.id,
      from: edge.source,
      to: edge.target,
      ...(edge.sourceHandle ? { fromPort: edge.sourceHandle } : {}),
      ...(edge.targetHandle ? { toPort: edge.targetHandle } : {}),
    }),
  );
  const layout: FlowData["layout"] = {
    positions,
    ...(base.layout.viewport ? { viewport: { ...base.layout.viewport } } : {}),
  };
  return { schema: FLOW_SCHEMA, purpose: base.purpose, graph: { nodes: flowNodes, edges: flowEdges }, layout };
}
