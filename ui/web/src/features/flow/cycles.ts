// Cycle queries over the semantic graph (iterative, so a 500-node chain never overflows the stack).
import type { FlowGraph } from "./types.ts";

function adjacency(graph: FlowGraph): Map<string, string[]> {
  const next = new Map<string, string[]>();
  for (const node of graph.nodes) next.set(node.id, []);
  for (const edge of graph.edges) next.get(edge.from)?.push(edge.to);
  return next;
}

/** True when `target` can be reached from `start` following edges (a node reaches itself only through a cycle). */
export function canReach(graph: FlowGraph, start: string, target: string): boolean {
  const next = adjacency(graph);
  const seen = new Set<string>();
  const stack = [...(next.get(start) ?? [])];
  while (stack.length) {
    const id = stack.pop() as string;
    if (id === target) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(next.get(id) ?? []));
  }
  return false;
}

/** Adding `from -> to` closes a cycle when `from` is already reachable from `to` (or they are the same node). */
export const wouldCloseCycle = (graph: FlowGraph, from: string, to: string): boolean =>
  from === to || canReach(graph, to, from);

/** Ids of every node that sits on a cycle (including self-loops); empty for an acyclic graph. Tarjan, iterative. */
export function findCycleNodes(graph: FlowGraph): string[] {
  const next = adjacency(graph);
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const found: string[] = [];
  let counter = 0;

  for (const root of next.keys()) {
    if (index.has(root)) continue;
    const work: { id: string; i: number }[] = [{ id: root, i: 0 }];
    index.set(root, counter);
    low.set(root, counter++);
    stack.push(root);
    onStack.add(root);
    while (work.length) {
      const frame = work[work.length - 1] as { id: string; i: number };
      const children = next.get(frame.id) ?? [];
      if (frame.i < children.length) {
        const child = children[frame.i++] as string;
        if (!next.has(child)) continue;
        if (!index.has(child)) {
          index.set(child, counter);
          low.set(child, counter++);
          stack.push(child);
          onStack.add(child);
          work.push({ id: child, i: 0 });
        } else if (onStack.has(child)) {
          low.set(frame.id, Math.min(low.get(frame.id) as number, index.get(child) as number));
        }
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.id, Math.min(low.get(parent.id) as number, low.get(frame.id) as number));
      if (low.get(frame.id) !== index.get(frame.id)) continue;
      const component: string[] = [];
      let top: string;
      do {
        top = stack.pop() as string;
        onStack.delete(top);
        component.push(top);
      } while (top !== frame.id);
      const selfLoop = component.length === 1 && (next.get(frame.id) ?? []).includes(frame.id);
      if (component.length > 1 || selfLoop) found.push(...component);
    }
  }
  return found;
}
