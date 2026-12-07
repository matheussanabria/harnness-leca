import { useEffect, useRef } from "react";
import { MAX_ZOOM, type MapPoint, MIN_ZOOM, type Tile } from "../../features/business/model.ts";

interface Props {
  points: MapPoint[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (id: string) => void;
  credit: string;
  /** Street map tiles under the pins; empty means the plain map. */
  tiles: Tile[];
  /** The search circle as drawn in the box (it moves and grows with the view). */
  circle: { cx: number; cy: number; r: number };
  zoom: number;
  onZoom: (factor: number) => void;
  onPan: (dx: number, dy: number) => void;
  onReset: () => void;
}

const W = 400;
const H = 340;
const STREETS_CREDIT = "mapa de ruas © OpenStreetMap contributors (ODbL)";
const STEP = 1.5;

/**
 * Map of the search area. The dashed circle is the area (drawn in SVG, decorative); every place is a real button
 * positioned over it, so mouse and keyboard work the same way. Zoom with the buttons or the wheel, move by dragging
 * the background. Street tiles come through this server (own cache).
 */
export function ScanMap({
  points,
  names,
  selected,
  onSelect,
  credit,
  tiles,
  circle,
  zoom,
  onZoom,
  onPan,
  onReset,
}: Props) {
  const box = useRef<HTMLFieldSetElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      onZoom(e.deltaY < 0 ? 1.25 : 1 / 1.25);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [onZoom]);

  const visible = points.filter((p) => p.x > -8 && p.x < W + 8 && p.y > -8 && p.y < H + 8);
  return (
    <div>
      <fieldset
        ref={box}
        className="neg-map"
        aria-label={`Mapa com ${visible.length} de ${points.length} lugares`}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          last.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const k = W / e.currentTarget.getBoundingClientRect().width;
          onPan((e.clientX - last.current.x) * k, (e.clientY - last.current.y) * k);
          last.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => {
          last.current = null;
        }}
        onPointerCancel={() => {
          last.current = null;
        }}
      >
        {tiles.length > 0 && (
          <div className="neg-tiles" aria-hidden="true">
            {tiles.map((t) => (
              <img
                key={t.key}
                src={t.url}
                alt=""
                draggable={false}
                style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${t.width}%`, height: `${t.height}%` }}
              />
            ))}
          </div>
        )}
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
          <circle cx={circle.cx} cy={circle.cy} r={circle.r} fill="none" stroke="var(--line)" strokeDasharray="6 6" />
        </svg>
        {visible.map((p) => (
          <button
            key={p.id}
            type="button"
            className={selected === p.id ? "neg-pin sel" : "neg-pin"}
            style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}
            aria-label={names[p.id] ?? p.id}
            aria-pressed={selected === p.id}
            onClick={() => onSelect(p.id)}
          />
        ))}
        <div className="neg-zoom">
          <button type="button" aria-label="Aproximar" disabled={zoom >= MAX_ZOOM} onClick={() => onZoom(STEP)}>
            <i className="fa-solid fa-plus" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Afastar" disabled={zoom <= MIN_ZOOM} onClick={() => onZoom(1 / STEP)}>
            <i className="fa-solid fa-minus" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Voltar à área da busca" onClick={onReset}>
            <i className="fa-solid fa-expand" aria-hidden="true" />
          </button>
        </div>
      </fieldset>
      <p className="neg-credit">
        {tiles.length > 0
          ? `Dados: ${credit}; ${STREETS_CREDIT}.`
          : `Mapa simples, sem imagens de fundo. Dados: ${credit}.`}
      </p>
    </div>
  );
}
