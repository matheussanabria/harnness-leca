// One strip of the timeline: speech density (top), loudness (bottom), clips, the pending mark and the playhead.
import { useMemo, useRef } from "react";
import type { Clip } from "../../features/video/clips-model.ts";
import { type Bar, barsFor, type Overview } from "../../features/video/clips-view.ts";
import { type ReactionMarker, reactionText, visibleMarkers } from "../../features/video/suggest-model.ts";

interface Props {
  overview: Overview | null;
  startMs: number;
  endMs: number;
  bars: number;
  items: Clip[];
  /** Ids of clips with a length warning (drawn amber). */
  warned: ReadonlySet<string>;
  mark: number | null;
  timeMs: number;
  onSeek: (ms: number) => void;
  /** The ampliada strip: drag to seek. Otherwise one click seeks. */
  drag?: boolean;
  /** The overview strip: press or drag anywhere (also the window box) to walk the zoom window there (EP-37.08). */
  dragWindow?: boolean;
  /** Region of the whole recording shown by the zoom strip. */
  box?: { startMs: number; endMs: number };
  /** Reaction markers to draw (empty when hidden). Clicking one seeks to it. */
  reactions?: ReactionMarker[];
  /** How far the text goes while the transcription is unfinished: the rest is striped. */
  limitMs?: number | null;
  label: string;
  slider?: { max: number };
  className?: string;
}

const RX_SLOTS = 300;
const pct = (ms: number, startMs: number, span: number) => `${((ms - startMs) / span) * 100}%`;
const height = (value: number) => `${Math.round(Math.max(0.04, value) * 100)}%`;

/** `known` is how many bars have text: past it the speech row stays blank instead of looking silent. */
export function Row({ bars, kind, known = bars.length }: { bars: Bar[]; kind: "speech" | "loud"; known?: number }) {
  return (
    <div className={`vc-row ${kind === "loud" ? "vc-loud" : ""}`} aria-hidden="true">
      {bars.map((b, i) => (
        <span
          key={i}
          className={kind === "speech" && b.silent && i < known ? "vc-quiet" : ""}
          style={{
            height: kind === "loud" ? height(b.loud) : i >= known ? 0 : b.silent ? undefined : height(b.speech),
          }}
        />
      ))}
    </div>
  );
}

export function TimelineStrip(p: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const span = Math.max(1, p.endMs - p.startMs);
  const bars = useMemo(
    () => (p.overview ? barsFor(p.overview, p.startMs, p.endMs, p.bars) : []),
    [p.overview, p.startMs, p.endMs, p.bars],
  );
  const at = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    p.onSeek(p.startMs + Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * span);
  };
  const visible = (c: Clip) => c.endMs > p.startMs && c.startMs < p.endMs;
  const a11y = p.slider
    ? {
        role: "slider",
        "aria-label": p.label,
        tabIndex: 0,
        "aria-valuemin": 0,
        "aria-valuemax": Math.round(p.slider.max / 1000),
        "aria-valuenow": Math.round(p.timeMs / 1000),
        "aria-valuetext": `${Math.floor(p.timeMs / 60000)} min ${Math.floor((p.timeMs % 60000) / 1000)} s`,
      }
    : { role: "img", "aria-label": p.label };
  return (
    <div
      ref={ref}
      {...a11y}
      className={`vc-tl ${p.drag ? "vc-zoomed" : ""} ${p.dragWindow ? "vce-overview" : ""} ${p.className ?? ""}`}
      onPointerDown={(e) => {
        const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-rx]");
        if (hit) return p.onSeek(Number(hit.dataset.rx));
        if (p.drag || p.dragWindow) {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        at(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && at(e.clientX)}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
    >
      <Row bars={bars} kind="speech" known={Math.ceil((((p.limitMs ?? p.endMs) - p.startMs) / span) * bars.length)} />
      <Row bars={bars} kind="loud" />
      {p.limitMs != null && p.limitMs < p.endMs && (
        <div
          className="vc-todo"
          style={{ left: pct(Math.max(p.limitMs, p.startMs), p.startMs, span) }}
          aria-hidden="true"
        />
      )}
      {p.items.filter(visible).map((c) => {
        const from = Math.max(c.startMs, p.startMs);
        const to = Math.min(c.endMs, p.endMs);
        return (
          <div
            key={c.id}
            className={`vc-region ${p.warned.has(c.id) ? "vc-warned" : ""}`}
            style={{ left: pct(from, p.startMs, span), width: `${((to - from) / span) * 100}%` }}
            aria-hidden="true"
          />
        );
      })}
      {p.mark !== null && p.mark >= p.startMs && p.mark <= p.endMs && (
        <div className="vc-mark" style={{ left: pct(p.mark, p.startMs, span) }} aria-hidden="true" />
      )}
      {p.box && (
        <div
          className="vc-box"
          style={{
            left: pct(p.box.startMs, p.startMs, span),
            width: `${((p.box.endMs - p.box.startMs) / span) * 100}%`,
          }}
          aria-hidden="true"
        />
      )}
      {visibleMarkers(p.reactions ?? [], p.startMs, p.endMs, RX_SLOTS).map((m) => (
        <span
          key={m.atMs}
          className={`vc-rx vc-rx-${m.strength}${m.kind === "grito" ? " vc-rx-g" : ""}`}
          style={{ left: pct(m.atMs, p.startMs, span) }}
          data-rx={m.atMs}
          title={reactionText(m)}
          aria-hidden="true"
        />
      ))}
      <div className="vc-head" style={{ left: pct(p.timeMs, p.startMs, span) }} aria-hidden="true" />
    </div>
  );
}
