// Floating format bar over the focused slide field (bold, underline, highlight, colour, alignment, size, clear).
// Inline marks use the browser editing commands on the live field and are then read back (sanitized) by the editor;
// alignment and size are document fields, so they go through the pure commands.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { esc } from "../../features/carousel/sanitize.ts";
import type { FieldTarget } from "./SlideTrack.tsx";

export type FormatAction =
  | { kind: "inline" }
  | { kind: "align"; value: "left" | "center" | "right" }
  | { kind: "size"; up: boolean }
  | { kind: "clear" };

interface Props {
  target: FieldTarget;
  onAction: (target: FieldTarget, action: FormatAction) => void;
}

function wrapHighlight(field: HTMLElement): void {
  const sel = getSelection();
  if (!sel?.rangeCount) return;
  const inside = sel.anchorNode?.parentElement?.closest(".hl");
  if (inside && field.contains(inside)) {
    inside.replaceWith(...inside.childNodes);
    return;
  }
  if (!sel.isCollapsed) document.execCommand("insertHTML", false, `<span class="hl">${esc(sel.toString())}</span>`);
}

export function FormatBar({ target, onAction }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const saved = useRef<Range | null>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const blockField = target.path.includes(".");

  useLayoutEffect(() => {
    const place = () => {
      const r = target.el.getBoundingClientRect();
      const w = bar.current?.offsetWidth ?? 360;
      const h = bar.current?.offsetHeight ?? 44;
      setPos({ left: Math.max(8, Math.min(innerWidth - w - 8, r.left)), top: Math.max(8, r.top - h - 10) });
    };
    place();
    addEventListener("scroll", place, true);
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", place, true);
      removeEventListener("resize", place);
    };
  }, [target]);

  useEffect(() => {
    const keep = () => {
      const sel = getSelection();
      if (sel?.rangeCount && target.el.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", keep);
    return () => document.removeEventListener("selectionchange", keep);
  }, [target]);

  const restore = () => {
    const sel = getSelection();
    if (saved.current && sel) {
      sel.removeAllRanges();
      sel.addRange(saved.current);
    }
  };
  const inline = (fn: () => void) => () => {
    restore();
    fn();
    onAction(target, { kind: "inline" });
  };
  const btn = (title: string, icon: string, onClick: () => void, disabled = false) => (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled}>
      <i className={icon} aria-hidden="true" />
    </button>
  );

  return (
    <div
      ref={bar}
      className="carousel-fmt"
      role="toolbar"
      aria-label="Formatação do texto"
      style={{ left: pos.left, top: pos.top }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== "INPUT") e.preventDefault();
      }}
    >
      {btn(
        "Negrito",
        "fa-solid fa-bold",
        inline(() => document.execCommand("bold")),
      )}
      {btn(
        "Sublinhado",
        "fa-solid fa-underline",
        inline(() => document.execCommand("underline")),
      )}
      {btn(
        "Destacar na cor da marca",
        "fa-solid fa-star",
        inline(() => wrapHighlight(target.el)),
      )}
      <input
        type="color"
        title="Cor do texto"
        aria-label="Cor do texto"
        onChange={(e) => {
          restore();
          document.execCommand("styleWithCSS", false, "true");
          document.execCommand("foreColor", false, e.target.value);
          document.execCommand("styleWithCSS", false, "false");
          onAction(target, { kind: "inline" });
        }}
      />
      <span className="carousel-fmt__sep" />
      {btn(
        "Alinhar à esquerda",
        "fa-solid fa-align-left",
        () => onAction(target, { kind: "align", value: "left" }),
        blockField,
      )}
      {btn(
        "Centralizar",
        "fa-solid fa-align-center",
        () => onAction(target, { kind: "align", value: "center" }),
        blockField,
      )}
      {btn(
        "Alinhar à direita",
        "fa-solid fa-align-right",
        () => onAction(target, { kind: "align", value: "right" }),
        blockField,
      )}
      <span className="carousel-fmt__sep" />
      {btn(
        "Aumentar fonte",
        "fa-solid fa-magnifying-glass-plus",
        () => onAction(target, { kind: "size", up: true }),
        blockField,
      )}
      {btn(
        "Diminuir fonte",
        "fa-solid fa-magnifying-glass-minus",
        () => onAction(target, { kind: "size", up: false }),
        blockField,
      )}
      {btn("Limpar formatação", "fa-solid fa-text-slash", () => onAction(target, { kind: "clear" }))}
    </div>
  );
}
