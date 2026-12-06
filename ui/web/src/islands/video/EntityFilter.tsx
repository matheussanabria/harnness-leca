// Chips that filter the pending suggestions by entity (EP-35.02). "Todas" clears the filter.

import type { Clip } from "../../features/video/clips-model.ts";
import { entityNames, filterSummary } from "../../features/video/entity-filter.ts";

interface Props {
  items: readonly Clip[];
  active: string | null;
  onChange: (name: string | null) => void;
}

export function EntityFilter({ items, active, onChange }: Props) {
  const names = entityNames(items);
  if (names.length === 0) return null;
  return (
    <div className="vc-entfilter">
      <fieldset className="vc-chips" aria-label="Filtrar por entidade">
        {[null, ...names].map((n) => (
          <button
            key={n ?? "all"}
            type="button"
            className="vc-chip"
            aria-pressed={n === active}
            onClick={() => onChange(n)}
          >
            {n ?? "Todas"}
          </button>
        ))}
      </fieldset>
      <p className="vc-mute vc-flush" role="status">
        {filterSummary(items, active)}
      </p>
    </div>
  );
}
