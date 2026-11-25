// Dock state of the carousel editor (EP-26.15): owned by the editor so the toolbar can open it, and saved per browser.
import { useCallback, useState } from "react";
import {
  type DockShape,
  type DockState,
  loadDock,
  revealSection,
  revealTab,
  saveDock,
} from "../../shared/dock/dock-state.ts";

export const DOCK_KEY = "harness.carousel.dock";
export const SECTIONS = ["elementos", "marca", "revisao"];
export const TABS = ["ambos", "camadas", "propriedades", "carrossel"];
const SHAPE: DockShape = { sections: SECTIONS, tabs: TABS, open: ["elementos"], tab: "ambos" };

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
  /** Expands the dock on a tab. */
  showTab: (tab: string) => void;
  toggleCollapsed: () => void;
}

export function useDockState(): DockControl {
  const [state, setState] = useState<DockState>(() => loadDock(storage(), DOCK_KEY, SHAPE));
  const change = useCallback((next: DockState) => {
    setState(next);
    saveDock(storage(), DOCK_KEY, next);
  }, []);
  const reveal = useCallback(
    (id: string) => change({ ...revealSection(state, id), tab: "carrossel" }),
    [change, state],
  );
  const showTab = useCallback((tab: string) => change(revealTab(state, tab)), [change, state]);
  const toggleCollapsed = useCallback(() => change({ ...state, collapsed: !state.collapsed }), [change, state]);
  return { state, change, reveal, showTab, toggleCollapsed };
}
