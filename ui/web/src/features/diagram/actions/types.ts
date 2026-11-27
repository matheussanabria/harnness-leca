// Types of the Mermaid action panel (EP-21.14). An action is a pure function over the diagram TEXT: the text stays the
// single source of truth, so the panel, the chat and typing by hand can never disagree about what the diagram is.
import type { DiagramType } from "../types.ts";

export type ActionResult =
  | {
      ok: true;
      text: string;
      /** 1-based lines of the NEW text that the action inserted or changed: the editor highlights them. */
      changedLines: number[];
      /** Plain-language note about the syntax that was written, so the person learns it instead of just trusting it. */
      explanation: string;
    }
  | { ok: false; message: string };

export interface Choice {
  value: string;
  label: string;
}

export type FieldKind = "text" | "textarea" | "number" | "choice" | "element";

export interface FieldSpec {
  name: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  /** For `choice`. */
  choices?: readonly Choice[];
  /** For `element`: which elements of the code fill the list (read from the text, so it is always up to date). */
  source?: "participants" | "entities";
  /** Initial value (a choice value, a number, or an element id left empty to pick the first one). */
  initial?: string;
  optional?: boolean;
  /** Short help shown under the field. */
  hint?: string;
  /** Plain-language question shown instead of the label; `{from}` and `{to}` are replaced by the chosen elements. */
  question?: string;
}

export interface ActionSpec {
  id: string;
  type: DiagramType;
  label: string;
  /** FontAwesome class (the project bans emojis). */
  icon: string;
  hint: string;
  fields: readonly FieldSpec[];
  run(text: string, values: Readonly<Record<string, string>>): ActionResult;
}

export const fail = (message: string): ActionResult => ({ ok: false, message });
