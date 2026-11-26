// "Organizar" menu: left to right, or top to bottom. The work is in useFlowLayout.
import { useState } from "react";
import type { LayoutDirection } from "../../../features/flow/layout.ts";
import type { FlowLayoutApi } from "./useFlowLayout.ts";

const ITEMS: { direction: LayoutDirection; icon: string; label: string }[] = [
  { direction: "RIGHT", icon: "fa-arrow-right", label: "Da esquerda para a direita" },
  { direction: "DOWN", icon: "fa-arrow-down", label: "De cima para baixo" },
];

export function FlowLayoutMenu({ layout, disabled }: { layout: FlowLayoutApi; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="diagram-menu-wrap">
      <button
        type="button"
        className="diagram-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled || layout.busy}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      >
        <i
          className={layout.busy ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-wand-magic-sparkles"}
          aria-hidden="true"
        />{" "}
        Organizar <i className="fa-solid fa-caret-down" aria-hidden="true" />
      </button>
      {open && (
        <div className="diagram-menu" role="menu" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
          {ITEMS.map((item) => (
            <button
              key={item.direction}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                void layout.run(item.direction);
              }}
            >
              <i className={`fa-solid ${item.icon}`} aria-hidden="true" /> {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
