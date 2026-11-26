// Actions shared by the toolbar buttons and the keyboard shortcuts (Delete, Ctrl+D, arrows, Ctrl+Z, Ctrl+Y).
import type { KeyboardEvent } from "react";
import { deleteEdge, deleteNode, duplicateNode, moveNode } from "../../../features/flow/commands.ts";
import { newId } from "../../../features/flow/ids.ts";
import type { FlowDoc } from "./useFlowDoc.ts";

const STEP = 10;
const BIG_STEP = 50;
const TYPING = new Set(["INPUT", "SELECT", "TEXTAREA"]);

export interface FlowActions {
  remove: () => void;
  duplicate: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export function useFlowActions(editor: FlowDoc): FlowActions {
  const { doc, selection } = editor;

  const remove = () => {
    if (selection.node) editor.apply(deleteNode(doc, selection.node));
    else if (selection.edge) editor.apply(deleteEdge(doc, selection.edge));
  };

  const duplicate = () => {
    if (!selection.node) return;
    const id = newId("n", new Set(doc.graph.nodes.map((node) => node.id)));
    if (editor.apply(duplicateNode(doc, selection.node, id))) editor.selectNode(id);
  };

  const nudge = (dx: number, dy: number) => {
    const id = selection.node;
    const at = id ? doc.layout.positions[id] : undefined;
    if (id && at) editor.apply(moveNode(doc, id, { x: at.x + dx, y: at.y + dy }));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLElement && TYPING.has(event.target.tagName)) return; // typing in the panel
    const key = event.key;
    const ctrl = event.ctrlKey || event.metaKey;
    const step = event.shiftKey ? BIG_STEP : STEP;
    if (key === "Delete" || key === "Backspace") remove();
    else if (ctrl && key.toLowerCase() === "z") (event.shiftKey ? editor.redo : editor.undo)();
    else if (ctrl && key.toLowerCase() === "y") editor.redo();
    else if (ctrl && key.toLowerCase() === "d") duplicate();
    else if (key === "ArrowLeft") nudge(-step, 0);
    else if (key === "ArrowRight") nudge(step, 0);
    else if (key === "ArrowUp") nudge(0, -step);
    else if (key === "ArrowDown") nudge(0, step);
    else return;
    event.preventDefault();
  };

  return { remove, duplicate, onKeyDown };
}
