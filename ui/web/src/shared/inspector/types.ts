// Generic inspector model (EP-26.14), shared by the carousel and, later, the Atelier layer tree.
// Plain data and callbacks: it knows nothing of either editor.
export interface InspectorNode {
  id: string;
  label: string;
  /** FontAwesome classes, e.g. "fa-solid fa-heading". */
  icon: string;
  hidden: boolean;
  /** Locked: no move, no hide, no remove, no point-out. */
  locked: boolean;
  /** Can be reordered with the arrows or by dragging, among the movable nodes of its group. */
  movable: boolean;
  removable?: boolean;
  /** Small hint after the name, e.g. "(vazio)". */
  badge?: string;
}

/** Nodes are reordered only inside their group (drag and arrows never cross groups). */
export interface InspectorGroup {
  id: string;
  title?: string;
  nodes: InspectorNode[];
}

export interface InspectorCallbacks {
  onSelect: (id: string) => void;
  onPointOut: (id: string) => void;
  onToggleHidden: (id: string) => void;
  onToggleLocked: (id: string) => void;
  /** Up (-1) or down (+1) among the movable nodes of the group. */
  onMove: (id: string, delta: -1 | 1) => void;
  /** Drag and drop: `fromId` took the place of `toId` (same group). */
  onDrop: (fromId: string, toId: string) => void;
  onRemove?: (id: string) => void;
}

export interface InspectorTab {
  id: string;
  label: string;
  icon: string;
}
