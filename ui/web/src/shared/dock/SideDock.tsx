// Side dock (EP-26.15): one fixed column on the right, resized with the mouse (or the arrow keys on the handle),
// collapsible to a 48 px icon rail. It knows no editor: the caller gives the rail items and the sections.
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useRef,
  useState,
} from "react";
import { clampWidth, DOCK_MAX, DOCK_MIN, DOCK_STEP, type DockState } from "./dock-state.ts";

export interface DockTab {
  id: string;
  label: string;
  icon: string;
}

export interface RailItem {
  id: string;
  icon: string;
  label: string;
  badge?: number;
}

interface Props {
  title: string;
  state: DockState;
  onChange: (next: DockState) => void;
  rail: RailItem[];
  /** Optional tab bar under the title; the active one is `state.tab`. */
  tabs?: DockTab[];
  onTab?: (id: string) => void;
  /** Rail icon click: expand and open that section. */
  onReveal: (id: string) => void;
  children: ReactNode;
}

export function SideDock({ title, state, onChange, rail, tabs, onTab, onReveal, children }: Props) {
  const [dragging, setDragging] = useState(false);
  const start = useRef({ x: 0, w: 0 });

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, w: state.width };
    setDragging(true);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    // The dock is on the right: dragging left makes it wider.
    onChange({ ...state, width: clampWidth(start.current.w + (start.current.x - e.clientX)) });
  };
  const onUp = () => setDragging(false);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowLeft" ? 1 : e.key === "ArrowRight" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    onChange({ ...state, width: clampWidth(state.width + dir * DOCK_STEP) });
  };
  const toggle = () => onChange({ ...state, collapsed: !state.collapsed });

  if (state.collapsed)
    return (
      <aside className="dock dock--rail" aria-label={title}>
        <div className="dock-rail">
          <button
            type="button"
            className="dock__ibtn"
            aria-label="Expandir painel"
            title="Expandir painel"
            onClick={toggle}
          >
            <i className="fa-solid fa-angles-left" aria-hidden="true" />
          </button>
          <span className="dock-rail__sep" />
          {rail.map((r) => (
            <button
              key={r.id}
              type="button"
              className="dock-rail__btn"
              aria-label={r.label}
              title={r.label}
              onClick={() => onReveal(r.id)}
            >
              <i className={r.icon} aria-hidden="true" />
              {r.badge ? <span className="dock-rail__n">{r.badge}</span> : null}
            </button>
          ))}
        </div>
      </aside>
    );

  return (
    <aside className="dock" aria-label={title} style={{ "--dock-w": `${state.width}px` } as CSSProperties}>
      {/* biome-ignore lint/a11y/useSemanticElements: a draggable splitter needs a focusable separator, <hr> is not interactive */}
      <div
        className={`dock__resizer${dragging ? " is-active" : ""}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="Largura do painel"
        aria-valuemin={DOCK_MIN}
        aria-valuemax={DOCK_MAX}
        aria-valuenow={state.width}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      />
      {dragging ? <span className="dock__width">{state.width} px</span> : null}
      <div className="dock__head">
        <b>{title}</b>
        <button
          type="button"
          className="dock__ibtn"
          aria-label="Recolher painel"
          title="Recolher painel"
          onClick={toggle}
        >
          <i className="fa-solid fa-angles-right" aria-hidden="true" />
        </button>
      </div>
      {tabs?.length ? (
        <div className="dock-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === state.tab}
              className={`dock-tab${t.id === state.tab ? " is-active" : ""}`}
              onClick={() => onTab?.(t.id)}
            >
              <i className={t.icon} aria-hidden="true" /> {t.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="dock__body">{children}</div>
    </aside>
  );
}
