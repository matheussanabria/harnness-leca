// Framework-free `flow@1` types (ADR-014): the semantic graph is separate from the layout, so a future executor reads
// `graph` only. Ids are model ids, never graphic (React Flow) ids.
export const FLOW_SCHEMA = "flow@1";
export const MAX_NODES = 500;
export const MAX_EDGES = 2000;
export const MAX_LABEL = 200;
export const MAX_GROUP = 60;
export const MAX_PARAM_KEY = 60;
export const MAX_PARAM_VALUE = 1000;

export type FlowPurpose = "doc" | "executable";

export interface FlowNode {
  id: string;
  /** A key of `NODE_TYPES`. */
  type: string;
  label: string;
  params: Record<string, string>;
  /** Visual and semantic grouping tag; absent means ungrouped. */
  group?: string;
}

export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  /** Output port of `from`; absent means the first output port of its type. */
  fromPort?: string;
  /** Input port of `to`; absent means the first input port of its type. */
  toPort?: string;
}

export interface FlowGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export interface FlowPosition {
  x: number;
  y: number;
}

export interface FlowViewport extends FlowPosition {
  zoom: number;
}

export interface FlowLayout {
  positions: Record<string, FlowPosition>;
  viewport?: FlowViewport;
}

export interface FlowData {
  schema: typeof FLOW_SCHEMA;
  purpose: FlowPurpose;
  graph: FlowGraph;
  layout: FlowLayout;
}
