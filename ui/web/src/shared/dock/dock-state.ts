// Side dock state (EP-26.15): width, collapsed flag and open sections. Pure, so it is tested in Node; the storage is
// injected (localStorage in the browser). Bad or missing stored values fall back to the defaults.
export const DOCK_MIN = 280;
export const DOCK_MAX = 560;
export const DOCK_DEFAULT = 340;
export const DOCK_RAIL = 48;
export const DOCK_STEP = 16;

export interface DockState {
  width: number;
  collapsed: boolean;
  /** Ids of the open sections; several can be open at once. */
  open: string[];
  /** Active tab of the dock; "" when the dock has no tabs. */
  tab: string;
}

export const clampWidth = (w: number): number =>
  Number.isFinite(w) ? Math.min(DOCK_MAX, Math.max(DOCK_MIN, Math.round(w))) : DOCK_DEFAULT;

export const defaultDock = (open: string[], tab = ""): DockState => ({
  width: DOCK_DEFAULT,
  collapsed: false,
  open,
  tab,
});

export const toggleSection = (s: DockState, id: string): DockState => ({
  ...s,
  open: s.open.includes(id) ? s.open.filter((x) => x !== id) : [...s.open, id],
});

/** Expands the dock and opens one section (used by the rail icons and the toolbar review button). */
export const revealSection = (s: DockState, id: string): DockState => ({
  ...s,
  collapsed: false,
  open: s.open.includes(id) ? s.open : [...s.open, id],
});

/** Expands the dock on a tab (rail icons). */
export const revealTab = (s: DockState, tab: string): DockState => ({ ...s, collapsed: false, tab });

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** What exists in the dock: a saved id that is no longer here never stays open or active. */
export interface DockShape {
  sections: string[];
  tabs: string[];
  open: string[];
  tab: string;
}

/** Reads the saved state, falling back to the shape's defaults. */
export function loadDock(storage: StorageLike | null, key: string, shape: DockShape): DockState {
  const base = defaultDock(shape.open, shape.tab);
  try {
    const raw = storage?.getItem(key);
    if (!raw) return base;
    const v = JSON.parse(raw) as Partial<DockState>;
    return {
      width: clampWidth(typeof v.width === "number" ? v.width : DOCK_DEFAULT),
      collapsed: v.collapsed === true,
      open: Array.isArray(v.open) ? v.open.filter((id): id is string => shape.sections.includes(id)) : base.open,
      tab: typeof v.tab === "string" && shape.tabs.includes(v.tab) ? v.tab : base.tab,
    };
  } catch {
    return base;
  }
}

export function saveDock(storage: StorageLike | null, key: string, state: DockState): void {
  try {
    storage?.setItem(key, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the dock simply does not remember this time.
  }
}
