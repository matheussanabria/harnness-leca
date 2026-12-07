import { circleRadiusPx, type MapPoint, type Tile } from "../../features/business/model.ts";

interface Props {
  points: MapPoint[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (id: string) => void;
  credit: string;
  /** Street map tiles under the pins; empty means the plain map. */
  tiles: Tile[];
}

const W = 400;
const H = 340;
const STREETS_CREDIT = "mapa de ruas © OpenStreetMap contributors (ODbL)";

/**
 * Map of the search area. The dashed circle is the area (drawn in SVG, decorative); every place is a real button
 * positioned over it, so mouse and keyboard work the same way. Street tiles come through this server (own cache).
 */
export function ScanMap({ points, names, selected, onSelect, credit, tiles }: Props) {
  return (
    <div>
      <fieldset className="neg-map" aria-label={`Mapa com ${points.length} lugares`}>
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
          <circle cx={W / 2} cy={H / 2} r={circleRadiusPx()} fill="none" stroke="var(--line)" strokeDasharray="6 6" />
        </svg>
        {points.map((p) => (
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
      </fieldset>
      <p className="neg-credit">
        {tiles.length > 0
          ? `Dados: ${credit}; ${STREETS_CREDIT}.`
          : `Mapa simples, sem imagens de fundo. Dados: ${credit}.`}
      </p>
    </div>
  );
}
