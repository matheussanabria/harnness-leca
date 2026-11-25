// Undo/redo for the flow reuses the generic immutable stack of the mind map: same semantics, no second copy.

export type { History } from "../mindmap/history.ts";
export { createHistory, HISTORY_CAP, push, redo, undo } from "../mindmap/history.ts";
