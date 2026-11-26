// Editing state of the open flow: the document with undo/redo, plus the selection. Every change goes through `apply`,
// which records one history step; commands that refuse return the same reference and record nothing.
import { useCallback, useState } from "react";
import { createHistory, type History, push, redo, undo } from "../../../features/flow/history.ts";
import type { FlowData } from "../../../features/flow/types.ts";

export interface Selection {
  node: string | null;
  edge: string | null;
}

const NONE: Selection = { node: null, edge: null };

export interface FlowDoc {
  doc: FlowData;
  selection: Selection;
  canUndo: boolean;
  canRedo: boolean;
  /** Records `next` as one undo step. Returns false when nothing changed. */
  apply: (next: FlowData) => boolean;
  undo: () => void;
  redo: () => void;
  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
}

export function useFlowDoc(initial: FlowData, onChange: (doc: FlowData) => void): FlowDoc {
  const [history, setHistory] = useState<History<FlowData>>(() => createHistory(initial));
  const [selection, setSelection] = useState<Selection>(NONE);

  // Selection that points at something a history step removed is dropped, so the panel never shows a ghost node.
  const settle = useCallback(
    (next: History<FlowData>) => {
      setHistory(next);
      setSelection((current) => ({
        node: current.node && next.present.graph.nodes.some((n) => n.id === current.node) ? current.node : null,
        edge: current.edge && next.present.graph.edges.some((e) => e.id === current.edge) ? current.edge : null,
      }));
      onChange(next.present);
    },
    [onChange],
  );

  const apply = useCallback(
    (next: FlowData) => {
      if (next === history.present) return false;
      settle(push(history, next));
      return true;
    },
    [history, settle],
  );

  return {
    doc: history.present,
    selection,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    apply,
    undo: () => settle(undo(history)),
    redo: () => settle(redo(history)),
    selectNode: (id) => setSelection({ node: id, edge: null }),
    selectEdge: (id) => setSelection({ node: null, edge: id }),
  };
}
