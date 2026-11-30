// Zoom window of the timeline: it stays still while the playhead moves inside it and re-centres when it leaves.
import { useEffect, useState } from "react";
import { ZOOM_LEVELS, zoomWindow } from "../../features/video/clips-model.ts";

export function useZoom(timeMs: number, totalMs: number) {
  const [index, setIndex] = useState(2);
  const [anchor, setAnchor] = useState(0);
  const level = ZOOM_LEVELS[index] ?? ZOOM_LEVELS[0];
  const win = zoomWindow(anchor, level.ms, totalMs);
  const outside = timeMs < win.startMs || timeMs > win.endMs;

  useEffect(() => {
    if (outside) setAnchor(timeMs);
  }, [outside, timeMs]);

  /** Returns the message for the live region. */
  const change = (delta: 1 | -1): string => {
    const next = Math.min(ZOOM_LEVELS.length - 1, Math.max(0, index + delta));
    if (next === index)
      return delta > 0 ? "Já está no zoom máximo (janela de 2 min)." : "Já está no zoom mínimo: a fonte toda.";
    setIndex(next);
    setAnchor(timeMs);
    return `Zoom: janela de ${(ZOOM_LEVELS[next] ?? level).label} ao redor do ponto de reprodução.`;
  };
  return { index, level, win, centerOn: setAnchor, zoomIn: () => change(1), zoomOut: () => change(-1) };
}
