// Public face of the action panel logic (EP-21.14): which actions a diagram type offers, the elements that fill the
// forms (read from the code, so they are always current) and the initial values of a form.
import type { DiagramType } from "../types.ts";
import { ER_ACTIONS, SEQUENCE_ACTIONS } from "./catalog.ts";
import { erEntities } from "./er.ts";
import { sequenceParticipants } from "./sequence.ts";
import type { ActionSpec, Choice, FieldSpec } from "./types.ts";

export type { ActionResult, ActionSpec, Choice, FieldSpec } from "./types.ts";

const BY_TYPE: Partial<Record<DiagramType, readonly ActionSpec[]>> = { sequence: SEQUENCE_ACTIONS, er: ER_ACTIONS };

/** Types that have an action panel: the others stay text only (flowcharts have the Flow editor, gantt is text). */
export const actionsFor = (type: DiagramType): readonly ActionSpec[] => BY_TYPE[type] ?? [];

/** The list a field of kind `element` shows, in the order of the code. */
export function elementChoices(source: NonNullable<FieldSpec["source"]>, text: string): Choice[] {
  if (source === "participants") {
    return sequenceParticipants(text).map((p) => ({
      value: p.id,
      label: p.label === p.id ? p.id : `${p.label} (${p.id})`,
    }));
  }
  return erEntities(text).map((name) => ({ value: name, label: name }));
}

/** Initial values of a form: the declared default, and for an element list the first element (the second for a target). */
export function initialValues(spec: ActionSpec, text: string): Record<string, string> {
  const values: Record<string, string> = {};
  const taken = new Set<string>();
  for (const field of spec.fields) {
    if (field.kind === "element" && field.source) {
      const options = elementChoices(field.source, text);
      const pick = field.optional ? undefined : (options.find((o) => !taken.has(o.value)) ?? options[0]);
      values[field.name] = pick ? pick.value : "";
      if (pick) taken.add(pick.value);
    } else values[field.name] = field.initial ?? "";
  }
  return values;
}

/** The question of a field with the chosen elements filled in. */
export function questionOf(field: FieldSpec, values: Readonly<Record<string, string>>): string {
  return (field.question ?? field.label)
    .replace("{from}", values.from || "primeira")
    .replace("{to}", values.to || "segunda");
}
