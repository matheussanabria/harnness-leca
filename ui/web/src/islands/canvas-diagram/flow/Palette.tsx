// Side palette: one chip per catalog type. Drag it onto the canvas, or click it to add at the center of the view.
import { NODE_TYPES } from "../../../features/flow/nodeTypes.ts";

export const PALETTE_MIME = "application/x-harness-flow-node";

export function Palette({ onAdd }: { onAdd: (type: string) => void }) {
  return (
    <aside className="flow-palette" aria-label="Elementos do fluxo">
      <h2>Elementos</h2>
      {Object.entries(NODE_TYPES).map(([type, spec]) => (
        <button
          key={type}
          type="button"
          className="flow-chip"
          draggable
          data-palette-type={type}
          style={{ "--flow-color": spec.color } as React.CSSProperties}
          onDragStart={(event) => {
            event.dataTransfer.setData(PALETTE_MIME, type);
            event.dataTransfer.effectAllowed = "copy";
          }}
          onClick={() => onAdd(type)}
        >
          <i className={spec.icon} aria-hidden="true" /> {spec.label}
        </button>
      ))}
    </aside>
  );
}
