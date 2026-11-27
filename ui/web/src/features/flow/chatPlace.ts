// Where the nodes of a reviewed chat change go (EP-21.10). Pure over an injected ELK engine. By default what the person
// positioned never moves: only nodes without a position are placed, next to the ones that stay. "Reorganize" replaces
// every position with a fresh layout. Without an engine (or when it fails) new nodes go in a row below the drawing.
import { type ElkLike, layoutFlow } from "./layout.ts";
import { NODE_SIZE } from "./nodeTypes.ts";
import type { FlowData, FlowLayout } from "./types.ts";

const GRID = 10;
const GAP = 40;
const snap = (value: number): number => Math.round(value / GRID) * GRID;

type Positions = FlowLayout["positions"];

const withPositions = (doc: FlowData, positions: Positions): FlowData => ({
  ...doc,
  layout: { ...doc.layout, positions },
});

/** True when the document has a node without a position (a new node from the chat). */
export const hasUnplaced = (doc: FlowData): boolean =>
  doc.graph.nodes.some((node) => doc.layout.positions[node.id] === undefined);

/** A row below the lowest node, used when no layout engine is available. */
function rowBelow(doc: FlowData): Positions {
  const placed = Object.values(doc.layout.positions);
  const left = placed.length ? Math.min(...placed.map((p) => p.x)) : 0;
  const top = placed.length ? Math.max(...placed.map((p) => p.y)) + NODE_SIZE.height + GAP : 0;
  const next: Positions = { ...doc.layout.positions };
  let slot = 0;
  for (const node of doc.graph.nodes) {
    if (next[node.id]) continue;
    next[node.id] = { x: snap(left + slot * (NODE_SIZE.width + GAP)), y: snap(top) };
    slot += 1;
  }
  return next;
}

type Spot = Positions[string];

const covers = (a: Spot, b: Spot): boolean =>
  Math.abs(a.x - b.x) < NODE_SIZE.width && Math.abs(a.y - b.y) < NODE_SIZE.height;

/** Slides a spot down until no node is under it. */
function freeSpot(spot: Spot, taken: Spot[]): Spot {
  let free = spot;
  while (taken.some((other) => covers(free, other))) free = { x: free.x, y: free.y + snap(NODE_SIZE.height + GAP) };
  return free;
}

/**
 * New nodes take the engine's spot shifted by the average gap between the engine and the nodes that stay, moved down
 * when that spot is occupied.
 */
function nearKept(doc: FlowData, fresh: Positions): Positions {
  const gaps = doc.graph.nodes.flatMap((node) => {
    const mine = doc.layout.positions[node.id];
    const theirs = fresh[node.id];
    return mine && theirs ? [{ x: mine.x - theirs.x, y: mine.y - theirs.y }] : [];
  });
  const mean = (axis: "x" | "y"): number =>
    gaps.length ? snap(gaps.reduce((sum, gap) => sum + gap[axis], 0) / gaps.length) : 0;
  const dx = mean("x");
  const dy = mean("y");
  const next: Positions = { ...doc.layout.positions };
  for (const node of doc.graph.nodes) {
    const spot = fresh[node.id];
    if (!next[node.id] && spot) next[node.id] = freeSpot({ x: spot.x + dx, y: spot.y + dy }, Object.values(next));
  }
  return next;
}

export async function placeReviewed(
  after: FlowData,
  organize: boolean,
  engine: (() => Promise<ElkLike>) | null,
): Promise<FlowData> {
  if (!organize && !hasUnplaced(after)) return after;
  try {
    if (!engine) throw new Error("no engine");
    const fresh = await layoutFlow(after.graph, "RIGHT", await engine());
    return withPositions(after, organize ? fresh : nearKept(after, fresh));
  } catch {
    return organize ? withPositions(after, rowBelow(withPositions(after, {}))) : withPositions(after, rowBelow(after));
  }
}
