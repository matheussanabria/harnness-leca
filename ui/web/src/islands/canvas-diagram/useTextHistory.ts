// Wires the editor's own undo history (features/diagram/textHistory.ts) to the keyboard. Ctrl+Z, Ctrl+Y and
// Ctrl+Shift+Z act on the diagram from its code area and from anywhere that is not another field, so the form fields,
// the title and the chat composer keep their own native undo.
import { type RefObject, useEffect, useRef } from "react";
import {
  type ChangeKind,
  createTextHistory,
  record,
  redoText,
  type TextHistory,
  undoText,
} from "../../features/diagram/textHistory.ts";

export interface EditorHistory {
  /** Applies new text and records it. */
  write: (next: string, kind: ChangeKind) => void;
  undo: () => void;
  redo: () => void;
}

function belongsToAnotherField(target: EventTarget | null, area: HTMLTextAreaElement | null): boolean {
  if (!(target instanceof HTMLElement) || target === area) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function useTextHistory({
  initial,
  area,
  locked,
  onText,
}: {
  initial: string;
  area: RefObject<HTMLTextAreaElement | null>;
  /** True while the code must not change (a chat change under review). */
  locked: () => boolean;
  /** Receives every new text, including the ones restored by undo and redo. */
  onText: (next: string) => void;
}): EditorHistory {
  const history = useRef<TextHistory>(createTextHistory(initial));
  const latest = useRef({ onText, locked });
  latest.current = { onText, locked };

  const api = useRef<EditorHistory | null>(null);
  if (!api.current) {
    const move = (step: (h: TextHistory) => TextHistory) => {
      if (latest.current.locked()) return;
      const next = step(history.current);
      if (next === history.current) return;
      history.current = next;
      latest.current.onText(next.present);
    };
    api.current = {
      write(next, kind) {
        history.current = record(history.current, next, kind, Date.now());
        latest.current.onText(next);
      },
      undo: () => move(undoText),
      redo: () => move(redoText),
    };
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const undo = key === "z" && !event.shiftKey;
      const redo = key === "y" || (key === "z" && event.shiftKey);
      if ((!undo && !redo) || belongsToAnotherField(event.target, area.current)) return;
      event.preventDefault();
      if (undo) api.current?.undo();
      else api.current?.redo();
    };
    // The context menu and the browser's Edit menu ask for the native undo: route them here too.
    const onBeforeInput = (event: InputEvent) => {
      if (event.target !== area.current) return;
      if (event.inputType !== "historyUndo" && event.inputType !== "historyRedo") return;
      event.preventDefault();
      if (event.inputType === "historyUndo") api.current?.undo();
      else api.current?.redo();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("beforeinput", onBeforeInput);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("beforeinput", onBeforeInput);
    };
  }, [area]);

  return api.current;
}
