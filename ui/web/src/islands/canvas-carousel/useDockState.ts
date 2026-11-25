// Dock state of the carousel editor (EP-26.15): owned by the editor so the toolbar can open it, and saved per browser.
import { useCallback, useState } from "react";
import { type DockState, loadDock, revealSection, saveDock } from "../../shared/dock/dock-state.ts";

export const DOCK_KEY = "harness.carousel.dock";
export const SECTIONS = ["slide", "elementos", "marca", "revisao"];
const DEFAULT_OPEN = ["slide"];

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export interface DockControl {
  state: DockState;
  change: (next: DockState) => void;
  /** Expands the dock and opens one section. */
  reveal: (id: string) => void;
  toggleCollapsed: () => void;
}

export function useDockState(): DockControl {
  const [state, setState] = useState<DockState>(() => loadDock(storage(), DOCK_KEY, SECTIONS, DEFAULT_OPEN));
  const change = useCallback((next: DockState) => {
    setState(next);
    saveDock(storage(), DOCK_KEY, next);
  }, []);
  const reveal = useCallback((id: string) => change(revealSection(state, id)), [change, state]);
  const toggleCollapsed = useCallback(() => change({ ...state, collapsed: !state.collapsed }), [change, state]);
  return { state, change, reveal, toggleCollapsed };
}
