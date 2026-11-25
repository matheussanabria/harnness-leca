// Inspector shell (EP-26.14): a tab bar and the content of the active tab, which the caller renders.
import type { ReactNode } from "react";
import type { InspectorTab } from "./types.ts";

interface Props {
  tabs: InspectorTab[];
  active: string;
  onTab: (id: string) => void;
  onClose?: () => void;
  title: string;
  children: ReactNode;
}

export function InspectorShell({ tabs, active, onTab, onClose, title, children }: Props) {
  return (
    <aside className="carousel-panel inspector-shell" aria-label={title}>
      <div className="carousel-panel__head">
        <b>{title}</b>
        {onClose ? (
          <button type="button" className="carousel-btn" aria-label="Fechar inspetor" onClick={onClose}>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="inspector-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === active}
            className={`inspector-tab${t.id === active ? " is-active" : ""}`}
            onClick={() => onTab(t.id)}
          >
            <i className={t.icon} aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>
      <div className="inspector-body" role="tabpanel">
        {children}
      </div>
    </aside>
  );
}
