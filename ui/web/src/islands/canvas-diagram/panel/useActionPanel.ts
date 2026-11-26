// State of the action panel (EP-21.14): which form is open, what it holds, running an action on the CURRENT code, the
// explanation of what was written and the lines highlighted for a few seconds. Undo belongs to the editor's history.
import { type RefObject, useEffect, useState } from "react";
import { type ActionSpec, elementChoices, initialValues } from "../../../features/diagram/actions/index.ts";

const MARK_MS = 5000;

export interface PanelOutcome {
  explanation: string;
  /** The code the action produced: the explanation and the highlight only make sense while it is still the code. */
  text: string;
  lines: readonly number[];
}

export interface ActionPanelState {
  openId: string;
  values: Record<string, string>;
  error: string;
  outcome: PanelOutcome | null;
  /** 1-based lines written by the last action, while they are highlighted. */
  marked: readonly number[];
  toggle: (spec: ActionSpec) => void;
  setValue: (name: string, value: string) => void;
  run: (spec: ActionSpec) => void;
  undo: () => void;
}

/** Keeps the chosen elements valid after the code changed: a name that disappeared falls back to the default. */
export function reconcile(spec: ActionSpec, values: Record<string, string>, source: string): Record<string, string> {
  const defaults = initialValues(spec, source);
  const next = { ...defaults, ...values };
  for (const field of spec.fields) {
    if (field.kind !== "element" || !field.source) continue;
    const chosen = next[field.name] ?? "";
    const exists = elementChoices(field.source, source).some((choice) => choice.value === chosen);
    if (!exists && !(field.optional && chosen === "")) next[field.name] = defaults[field.name] ?? "";
  }
  return next;
}

export function useActionPanel({
  source,
  area,
  onWrite,
  onUndo,
}: {
  source: string;
  area: RefObject<HTMLTextAreaElement | null>;
  onWrite: (next: string) => void;
  onUndo: () => void;
}): ActionPanelState {
  const [open, setOpen] = useState<ActionSpec | null>(null);
  const [stored, setStored] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<PanelOutcome | null>(null);
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (!outcome) return;
    setFresh(true);
    const timer = setTimeout(() => setFresh(false), MARK_MS);
    return () => clearTimeout(timer);
  }, [outcome]);

  const current = outcome && outcome.text === source ? outcome : null;

  function run(spec: ActionSpec) {
    const result = spec.run(source, reconcile(spec, stored, source));
    if (!result.ok) return setError(result.message);
    setError("");
    // Text fields start empty for the next item; choices and chosen elements stay, so a series is quick to type.
    const sticky = new Set(spec.fields.filter((f) => f.kind === "choice" || f.kind === "element").map((f) => f.name));
    setStored((kept) => Object.fromEntries(Object.entries(kept).filter(([name]) => sticky.has(name))));
    onWrite(result.text);
    setOutcome({ explanation: result.explanation, text: result.text, lines: result.changedLines });
    // The code is where the change happened: Ctrl+Z from here undoes it.
    area.current?.focus({ preventScroll: true });
  }

  return {
    openId: open?.id ?? "",
    values: open ? reconcile(open, stored, source) : stored,
    error,
    outcome: current,
    marked: current && fresh ? current.lines : [],
    toggle(spec) {
      setError("");
      setStored({});
      setOpen((previous) => (previous?.id === spec.id ? null : spec));
    },
    setValue(name, value) {
      setError("");
      setStored((kept) => ({ ...kept, [name]: value }));
    },
    run,
    undo() {
      onUndo();
      setOutcome(null);
    },
  };
}
