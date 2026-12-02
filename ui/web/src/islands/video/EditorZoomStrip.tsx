// Zoom strip of an open clip card (EP-37.04): drag the start and end handles, drag the background or use the wheel to
// walk the window, a click seeks. Handles answer to the arrow keys (1 s, Shift 10 s).
import { useEffect, useMemo, useRef } from "react";
import { keyStep, panWindow, timeAt, type Win } from "../../features/video/clip-editor.ts";
import { type Clip, type Edge, stamp } from "../../features/video/clips-model.ts";
import { barsFor, type Overview } from "../../features/video/clips-view.ts";
import { Row } from "./TimelineStrip.tsx";

interface Props {
  overview: Overview | null;
  clip: Clip;
  win: Win;
  totalMs: number;
  timeMs: number;
  onWin: (win: Win) => void;
  /** While dragging a handle. */
  onEdge: (edge: Edge, ms: number) => void;
  /** When the handle is let go: the edge snaps to the nearest word. */
  onRelease: (edge: Edge) => void;
  onNudge: (edge: Edge, deltaMs: number) => void;
  onSeek: (ms: number) => void;
}

const BARS = 80;
const CLICK_PX = 4;
const pct = (ms: number, win: Win) => `${((ms - win.startMs) / (win.endMs - win.startMs)) * 100}%`;
const NAMES: Record<Edge, string> = { start: "Início", end: "Fim" };

export function EditorZoomStrip(p: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef(p);
  live.current = p;
  const bars = useMemo(
    () => (p.overview ? barsFor(p.overview, p.win.startMs, p.win.endMs, BARS) : []),
    [p.overview, p.win.startMs, p.win.endMs],
  );

  // The wheel walks the window; it needs a listener that is not passive to stop the page from scrolling.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { win, totalMs, onWin } = live.current;
      onWin(panWindow(win, Math.sign(e.deltaY || e.deltaX) * 10_000, totalMs));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const edge = (e.target as HTMLElement).closest<HTMLElement>("[data-edge]")?.dataset.edge as Edge | undefined;
    const rect = el.getBoundingClientRect();
    const first = live.current.win;
    const x0 = e.clientX;
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      const now = live.current;
      if (edge) return now.onEdge(edge, timeAt(m.clientX, rect, now.win));
      if (Math.abs(m.clientX - x0) > CLICK_PX) moved = true;
      const span = first.endMs - first.startMs;
      now.onWin(panWindow(first, -((m.clientX - x0) / rect.width) * span, now.totalMs));
    };
    const up = (u: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (edge) live.current.onRelease(edge);
      else if (!moved) live.current.onSeek(timeAt(u.clientX, rect, live.current.win));
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const inside = (ms: number) => ms >= p.win.startMs && ms <= p.win.endMs;
  const from = Math.max(p.clip.startMs, p.win.startMs);
  const to = Math.min(p.clip.endMs, p.win.endMs);
  return (
    <section
      ref={ref}
      className="vc-tl vc-zoomed vce-zoom"
      aria-label="Faixa ampliada do recorte: arraste as alças verdes ou o fundo"
      onPointerDown={onDown}
    >
      <Row bars={bars} kind="speech" />
      <Row bars={bars} kind="loud" />
      {to > from && (
        <div
          className="vc-region"
          style={{ left: pct(from, p.win), width: `${((to - from) / (p.win.endMs - p.win.startMs)) * 100}%` }}
          aria-hidden="true"
        />
      )}
      {inside(p.timeMs) && <div className="vc-head" style={{ left: pct(p.timeMs, p.win) }} aria-hidden="true" />}
      {(["start", "end"] as const).map((edge) => {
        const ms = edge === "start" ? p.clip.startMs : p.clip.endMs;
        if (!inside(ms)) return null;
        return (
          <button
            key={edge}
            type="button"
            role="slider"
            className={`vce-handle vce-${edge}`}
            data-edge={edge}
            style={{ left: pct(ms, p.win) }}
            aria-label={`${NAMES[edge]} do recorte`}
            aria-valuemin={0}
            aria-valuemax={Math.round(p.totalMs / 1000)}
            aria-valuenow={Math.round(ms / 1000)}
            aria-valuetext={stamp(ms)}
            onKeyDown={(e) => {
              const step = keyStep(e.key, e.shiftKey);
              if (step === null) return;
              e.preventDefault();
              p.onNudge(edge, step);
            }}
          />
        );
      })}
    </section>
  );
}
