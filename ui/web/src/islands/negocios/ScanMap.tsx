import { circleRadiusPx, type MapPoint } from "../../features/business/model.ts";

interface Props {
  points: MapPoint[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (id: string) => void;
  credit: string;
}

const W = 400;
const H = 340;

/**
 * Plain map with no tiles: no extra dependency and no tile-server licence. The dashed circle is the search area (drawn
 * in SVG, decorative); every place is a real button positioned over it, so mouse and keyboard work the same way.
 */
export function ScanMap({ points, names, selected, onSelect, credit }: Props) {
  return (
    <div>
      <fieldset className="neg-map" aria-label={`Mapa com ${points.length} lugares`}>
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
      <p className="neg-credit">Mapa simples, sem imagens de fundo. Dados: {credit}.</p>
    </div>
  );
}
