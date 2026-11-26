// Creates a node centered on a flow-space point, with a fresh id. Pure, shared by drop and click.
import { addNode } from "../../../features/flow/commands.ts";
import { newId } from "../../../features/flow/ids.ts";
import { NODE_SIZE } from "../../../features/flow/nodeTypes.ts";
import type { FlowData } from "../../../features/flow/types.ts";

const snap = (value: number): number => Math.round(value / 10) * 10;

export function addNodeAtCenter(
  doc: FlowData,
  type: string,
  center: { x: number; y: number },
): { doc: FlowData; id: string } {
  const id = newId("n", new Set(doc.graph.nodes.map((node) => node.id)));
  const at = { x: snap(center.x - NODE_SIZE.width / 2), y: snap(center.y - NODE_SIZE.height / 2) };
  return { doc: addNode(doc, id, type, at, ""), id };
}
