// Editor keyboard shortcuts (split out of CarouselEditor in EP-26.06): undo and redo, previous and next slide.
// Keys typed inside a field, an input or a dialog are left alone.
import { useEffect } from "react";

interface Keyed {
  undo: () => void;
  redo: () => void;
  setIndex: (i: number) => void;
}

export function useEditorKeys(doc: Keyed, index: number): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("[data-campo],input,textarea,select,dialog")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.shiftKey ? doc.redo() : doc.undo();
      } else if (e.key === "ArrowLeft") doc.setIndex(index - 1);
      else if (e.key === "ArrowRight") doc.setIndex(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doc, index]);
}
