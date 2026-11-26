// Automatic layout of a flow (EP-21.09). Pure: it reads `graph` and node sizes, asks an injected ELK engine for the
// coordinates and returns `layout.positions`; it never touches `graph`. The engine is injected so Node tests use the
// bundled ELK and the browser uses the Web Worker one (elkLoader.ts).
import type { ElkNode } from "elkjs/lib/elk-api";
import { NODE_SIZE } from "./nodeTypes.ts";
import type { FlowData, FlowGraph, FlowLayout } from "./types.ts";

export type LayoutDirection = "RIGHT" | "DOWN";

export interface ElkLike {
  layout(graph: ElkNode): Promise<ElkNode>;
}

export type NodeSizes = Readonly<Record<string, { width: number; height: number }>>;

/** Fixed options of the story: layered algorithm, fixed spacing. Only the direction varies. */
export const LAYOUT_OPTIONS = Object.freeze({
  "elk.algorithm": "layered",
  "elk.spacing.nodeNode": "40",
  "elk.layered.spacing.nodeNodeBetweenLayers": "80",
});

const GRID = 10;
const snap = (value: number): number => Math.round(value / GRID) * GRID;

export function buildElkGraph(graph: FlowGraph, direction: LayoutDirection, sizes: NodeSizes = {}): ElkNode {
  const ids = new Set(graph.nodes.map((node) => node.id));
  return {
    id: "flow",
    layoutOptions: { ...LAYOUT_OPTIONS, "elk.direction": direction },
    children: graph.nodes.map((node) => ({
      id: node.id,
      width: sizes[node.id]?.width ?? NODE_SIZE.width,
      height: sizes[node.id]?.height ?? NODE_SIZE.height,
    })),
    // An edge to a node that does not exist would make ELK throw; validation reports it, layout just skips it.
    edges: graph.edges
      .filter((edge) => ids.has(edge.from) && ids.has(edge.to))
      .map((edge) => ({ id: edge.id, sources: [edge.from], targets: [edge.to] })),
  };
}

/** Positions (top-left, snapped to the 10-unit grid of the editor) for every node of the graph. */
export async function layoutFlow(
  graph: FlowGraph,
  direction: LayoutDirection,
  elk: ElkLike,
  sizes?: NodeSizes,
): Promise<FlowLayout["positions"]> {
  if (graph.nodes.length === 0) return {};
  const placed = await elk.layout(buildElkGraph(graph, direction, sizes));
  const positions: FlowLayout["positions"] = {};
  for (const child of placed.children ?? []) positions[child.id] = { x: snap(child.x ?? 0), y: snap(child.y ?? 0) };
  return positions;
}

/** True when some node has no stored position: a flow that came from an AI answer, with no coordinates yet. */
export const missingPositions = (doc: FlowData): boolean =>
  doc.graph.nodes.some((node) => doc.layout.positions[node.id] === undefined);
