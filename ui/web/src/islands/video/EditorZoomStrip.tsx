// Zoom strip of an open clip card (EP-37.04, EP-37.08): the clip on the recording, with the white line of the video time and
// an orange line for each frame key (EP-37.05). Drag the white line or press the background to move the video, drag an
// orange line to move its key, drag a green handle to change the clip edge. Only the wheel (and the buttons) walk the
// window. Lines and handles answer to the arrow keys (1 s, Shift 10 s).
import { type PointerEvent as ReactPointer, useEffect, useMemo, useRef } from "react";
import { keyStep, panWindow, timeAt, type Win } from "../../features/video/clip-editor.ts";
import { type Clip, type Edge, stamp } from "../../features/video/clips-model.ts";
import { barsFor, type Overview } from "../../features/video/clips-view.ts";
import { keysOf } from "../../features/video/crop-keys.ts";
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
  /** A frame key is dragged: its time counted from the clip start. False when the move was refused. */
  onKeyMove: (fromMs: number, toMs: number) => boolean;
}

const BARS = 80;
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

  const onDown = (e: ReactPointer<HTMLDivElement>) => {
    const el = e.currentTarget;
    const target = e.target as HTMLElement;
    const edge = target.closest<HTMLElement>("[data-edge]")?.dataset.edge as Edge | undefined;
    const keyAt = target.closest<HTMLElement>("[data-key]")?.dataset.key;
    const rect = el.getBoundingClientRect();
    let key = keyAt === undefined ? null : Number(keyAt);
    el.setPointerCapture(e.pointerId);
    if (!edge && key === null) live.current.onSeek(timeAt(e.clientX, rect, live.current.win));
    const move = (m: PointerEvent) => {
      const now = live.current;
      const ms = timeAt(m.clientX, rect, now.win);
      if (edge) return now.onEdge(edge, ms);
      if (key !== null) {
        const to = ms - now.clip.startMs;
        if (now.onKeyMove(key, to)) key = Math.round(Math.min(Math.max(0, to), now.clip.endMs - now.clip.startMs - 1));
        return;
      }
      now.onSeek(ms);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (edge) live.current.onRelease(edge);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const inside = (ms: number) => ms >= p.win.startMs && ms <= p.win.endMs;
  const from = Math.max(p.clip.startMs, p.win.startMs);
  const to = Math.min(p.clip.endMs, p.win.endMs);
  const arrows = (apply: (step: number) => void) => (e: React.KeyboardEvent) => {
    const step = keyStep(e.key, e.shiftKey);
    if (step === null) return;
    e.preventDefault();
    apply(step);
  };
  return (
    <section
      ref={ref}
      className="vc-tl vc-zoomed vce-zoom"
      aria-label="Faixa do recorte: a linha branca é o vídeo, as laranja são os pontos de enquadramento, as alças verdes são o início e o fim"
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
      {keysOf(p.clip).map((k) => {
        const ms = p.clip.startMs + k.atMs;
        if (!inside(ms)) return null;
        return (
          <button
            key={k.atMs}
            type="button"
            role="slider"
            className="vce-keyline"
            data-key={k.atMs}
            style={{ left: pct(ms, p.win) }}
            aria-label={`Ponto de enquadramento em ${stamp(k.atMs).slice(0, -2)}`}
            aria-valuemin={0}
            aria-valuemax={Math.round((p.clip.endMs - p.clip.startMs) / 1000)}
            aria-valuenow={Math.round(k.atMs / 1000)}
            aria-valuetext={`${stamp(k.atMs).slice(0, -2)}, posição ${Math.round(k.x * 100)}%`}
            onKeyDown={arrows((step) => p.onKeyMove(k.atMs, k.atMs + step))}
          />
        );
      })}
      {inside(p.timeMs) && (
        <button
          type="button"
          role="slider"
          className="vce-playhead"
          style={{ left: pct(p.timeMs, p.win) }}
          aria-label="Posição do vídeo"
          aria-valuemin={0}
          aria-valuemax={Math.round(p.totalMs / 1000)}
          aria-valuenow={Math.round(p.timeMs / 1000)}
          aria-valuetext={stamp(p.timeMs)}
          onKeyDown={arrows((step) => p.onSeek(p.timeMs + step))}
        />
      )}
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
            onKeyDown={arrows((step) => p.onNudge(edge, step))}
          />
        );
      })}
    </section>
  );
}
