// Keyboard shortcuts of the "Recortes" step. They are off while the person types or a dialog is open.
import { useEffect, useRef } from "react";

export interface KeyActions {
  markIn: () => void;
  markOut: () => void;
  toggle: () => void;
  seekBy: (deltaMs: number) => void;
  zoom: (delta: 1 | -1) => void;
}

const TYPING = new Set(["INPUT", "SELECT", "TEXTAREA"]);

export function useClipKeys(actions: KeyActions) {
  const ref = useRef(actions);
  ref.current = actions;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (document.querySelector("dialog[open]")) return;
      const el = e.target as HTMLElement;
      if (TYPING.has(el.tagName) || el.isContentEditable || el.getAttribute("role") === "tab") return;
      const a = ref.current;
      const key = e.key.toLowerCase();
      if (key === "i") a.markIn();
      else if (key === "o") a.markOut();
      else if (e.key === "+" || e.key === "=") a.zoom(1);
      else if (e.key === "-" || e.key === "_") a.zoom(-1);
      else if (e.key === " " && el.tagName !== "BUTTON") a.toggle();
      else if (e.key === "ArrowLeft") a.seekBy(e.shiftKey ? -10_000 : -1000);
      else if (e.key === "ArrowRight") a.seekBy(e.shiftKey ? 10_000 : 1000);
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
