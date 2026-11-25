// Small controls of the layer properties (EP-26.16): number, select, colour, four-sides box and a titled block.
// A number field keeps its own text while it is being typed and follows the document otherwise (for example when
// the layer is dragged on the slide). Empty means automatic.
import { type ReactNode, useEffect, useRef, useState } from "react";

const fmt = (v: number | undefined): string => (v === undefined ? "" : String(v));

interface NumProps {
  label: ReactNode;
  title: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  placeholder?: string;
  step?: number;
  disabled?: boolean;
}

export function NumField({ label, title, value, onChange, placeholder = "auto", step = 1, disabled }: NumProps) {
  const [text, setText] = useState(fmt(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(fmt(value));
  }, [value]);
  return (
    <label className="lp-num" title={title}>
      <span className="lp-num__l">{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={title}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          setText(fmt(value));
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          const next = Math.round(((value ?? 0) + (e.key === "ArrowUp" ? step : -step)) * 10) / 10;
          setText(String(next));
          onChange(next);
        }}
        onChange={(e) => {
          setText(e.target.value);
          const t = e.target.value.trim().replace(",", ".");
          if (t === "") return onChange(undefined);
          const n = Number(t);
          if (Number.isFinite(n)) onChange(n);
        }}
      />
    </label>
  );
}

interface SelProps<T extends string | number> {
  label: string;
  value: T | undefined;
  options: [T, string][];
  onChange: (v: T | undefined) => void;
  disabled?: boolean;
}

export function SelField<T extends string | number>({ label, value, options, onChange, disabled }: SelProps<T>) {
  return (
    <label className="lp-sel">
      <span className="lp-sr">{label}</span>
      <select
        value={value === undefined ? "" : String(value)}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === "" ? undefined : (options.find(([v]) => String(v) === raw)?.[0] as T));
        }}
      >
        <option value="">{label}: automático</option>
        {options.map(([v, name]) => (
          <option key={String(v)} value={String(v)}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

interface ColorProps {
  label: string;
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  disabled?: boolean;
}

export function ColorField({ label, value, onChange, disabled }: ColorProps) {
  const [text, setText] = useState(value ?? "");
  useEffect(() => setText(value ?? ""), [value]);
  return (
    <div className="lp-color">
      <input
        type="color"
        value={value ?? "#000000"}
        disabled={disabled}
        aria-label={`${label} (seletor)`}
        onChange={(e) => onChange(e.target.value)}
      />
      <input
        type="text"
        value={text}
        placeholder="#RRGGBB"
        disabled={disabled}
        aria-label={label}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim() === "") onChange(undefined);
          else if (/^#[0-9a-f]{6}$/i.test(e.target.value.trim())) onChange(e.target.value.trim());
        }}
      />
      <button
        type="button"
        className="carousel-btn"
        aria-label={`Limpar ${label}`}
        title="Automático"
        disabled={disabled || value === undefined}
        onClick={() => onChange(undefined)}
      >
        <i className="fa-solid fa-minus" aria-hidden="true" />
      </button>
    </div>
  );
}

export type Four = [number, number, number, number];
const SIDES = ["T", "D", "B", "E"] as const;
const SIDE_NAMES = ["topo", "direita", "baixo", "esquerda"] as const;

interface BoxProps {
  label: string;
  value: Four | undefined;
  onChange: (v: Four | undefined) => void;
  disabled?: boolean;
}

/** Top, right, bottom and left in one row; all zero goes back to automatic. */
export function BoxField({ label, value, onChange, disabled }: BoxProps) {
  const now: Four = value ?? [0, 0, 0, 0];
  return (
    <fieldset className="lp-box">
      <legend className="lp-sr">{label}</legend>
      {SIDES.map((s, k) => (
        <NumField
          key={s}
          label={s}
          title={`${label}: ${SIDE_NAMES[k]}`}
          value={value ? now[k] : undefined}
          placeholder="0"
          disabled={disabled}
          onChange={(v) => {
            const next = [...now] as Four;
            next[k] = v ?? 0;
            onChange(next.some((n) => n) ? next : undefined);
          }}
        />
      ))}
    </fieldset>
  );
}

export function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="lp-block" aria-label={title}>
      <h4 className="lp-block__t">{title}</h4>
      {children}
    </section>
  );
}
