// One accordion section of the side dock (EP-26.15): a header button and a body shown while the section is open.
import type { ReactNode } from "react";

interface Props {
  id: string;
  title: string;
  icon: string;
  open: boolean;
  onToggle: (id: string) => void;
  /** Small count after the title; `warn` paints it as an alert. */
  count?: number;
  warn?: boolean;
  children: ReactNode;
}

export function DockSection({ id, title, icon, open, onToggle, count, warn, children }: Props) {
  return (
    <section className={`dock-sec${open ? " is-open" : ""}`} data-section={id}>
      <button
        type="button"
        className="dock-sec__head"
        aria-expanded={open}
        aria-controls={`dock-sec-${id}`}
        onClick={() => onToggle(id)}
      >
        <i className="fa-solid fa-chevron-down dock-sec__chev" aria-hidden="true" />
        <i className={`${icon} dock-sec__ico`} aria-hidden="true" />
        <span className="dock-sec__title">{title}</span>
        {count !== undefined ? <span className={`dock-sec__n${warn ? " is-warn" : ""}`}>{count}</span> : null}
      </button>
      {open ? (
        <div className="dock-sec__body" id={`dock-sec-${id}`}>
          {children}
        </div>
      ) : null}
    </section>
  );
}
