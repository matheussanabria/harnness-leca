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
}

export const clampWidth = (w: number): number =>
  Number.isFinite(w) ? Math.min(DOCK_MAX, Math.max(DOCK_MIN, Math.round(w))) : DOCK_DEFAULT;

export const defaultDock = (open: string[]): DockState => ({ width: DOCK_DEFAULT, collapsed: false, open });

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

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Reads the saved state; `known` are the section ids that exist, so a stale id never stays open. */
export function loadDock(storage: StorageLike | null, key: string, known: string[], fallbackOpen: string[]): DockState {
  const base = defaultDock(fallbackOpen);
  try {
    const raw = storage?.getItem(key);
    if (!raw) return base;
    const v = JSON.parse(raw) as Partial<DockState>;
    return {
      width: clampWidth(typeof v.width === "number" ? v.width : DOCK_DEFAULT),
      collapsed: v.collapsed === true,
      open: Array.isArray(v.open) ? v.open.filter((id): id is string => known.includes(id)) : base.open,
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
