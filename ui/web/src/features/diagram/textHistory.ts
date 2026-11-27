// Undo history of the diagram editor (EP-21.14). The editor keeps its own because the browser's native undo stack is
// shared by every field of the page: typing in a panel form would sit between two actions. One history for everything
// that changes the code: typing (grouped while the person keeps typing), a panel action and an accepted chat change
// (one step each). Pure; the clock is injected.
export const HISTORY_CAP = 200;
/** Keystrokes closer than this belong to the same undo step. */
export const TYPING_GAP_MS = 700;

export type ChangeKind = "type" | "step";

export interface TextHistory {
  past: string[];
  present: string;
  future: string[];
  lastKind: ChangeKind | null;
  lastAt: number;
}

export const createTextHistory = (present: string): TextHistory => ({
  past: [],
  present,
  future: [],
  lastKind: null,
  lastAt: 0,
});

export function record(history: TextHistory, next: string, kind: ChangeKind, now: number): TextHistory {
  if (next === history.present) return history;
  const grouped = kind === "type" && history.lastKind === "type" && now - history.lastAt < TYPING_GAP_MS;
  const past = grouped ? history.past : [...history.past, history.present].slice(-HISTORY_CAP);
  return { past, present: next, future: [], lastKind: kind, lastAt: now };
}

export function undoText(history: TextHistory): TextHistory {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    lastKind: null,
    lastAt: 0,
  };
}

export function redoText(history: TextHistory): TextHistory {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future, lastKind: null, lastAt: 0 };
}
