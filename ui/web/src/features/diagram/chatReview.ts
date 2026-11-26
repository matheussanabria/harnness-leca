// What the person reviews before a chat change touches the diagram (EP-21.05): the new text is validated, compared
// with the open one line by line, and either offered ("ready") or reported ("invalid") so the island can ask the model
// to repair it once. Pure over an injected validator. The repair policy is one automatic attempt per answer.
import { type ApplyEvent, applyBlocks } from "./chatBlocks.ts";
import { type DiffRow, lineDiff } from "./lineDiff.ts";
import type { ValidationResult } from "./types.ts";

export type ReviewPlan =
  | {
      status: "ready";
      before: string;
      after: string;
      rows: DiffRow[];
      added: number;
      removed: number;
      notes: string[];
      explanation: string;
      /** The model produced the very same text: nothing to accept. */
      unchanged: boolean;
      /** This answer was the automatic repair of a previous invalid one. */
      repair: boolean;
    }
  | { status: "invalid"; after: string; message: string; line?: number; explanation: string; notes: string[] };

export type RepairPhase = "idle" | "repairing";

export async function planReview(
  current: string,
  event: ApplyEvent,
  validate: (source: string) => Promise<ValidationResult>,
  phase: RepairPhase = "idle",
): Promise<ReviewPlan> {
  const { source: after, notes } = applyBlocks(current, event.blocks);
  const checked = await validate(after);
  if (!checked.ok) {
    return {
      status: "invalid",
      after,
      message: checked.message,
      ...(checked.line ? { line: checked.line } : {}),
      explanation: event.explanation,
      notes,
    };
  }
  const { rows, added, removed } = lineDiff(current, after);
  return {
    status: "ready",
    before: current,
    after,
    rows,
    added,
    removed,
    notes,
    explanation: event.explanation,
    unchanged: added === 0 && removed === 0,
    repair: phase === "repairing",
  };
}

/**
 * One automatic repair per answer: the first invalid answer asks the model again, a second invalid one in a row gives up
 * and the person only sees a note. Any valid answer resets the policy.
 */
export function nextRepairPhase(phase: RepairPhase, plan: ReviewPlan): { phase: RepairPhase; ask: boolean } {
  if (plan.status === "ready") return { phase: "idle", ask: false };
  return phase === "idle" ? { phase: "repairing", ask: true } : { phase: "idle", ask: false };
}

const SOURCE_IN_MESSAGE_MAX = 4000;

/** The message the island sends to the chat by itself, so the person does not have to relay the error. */
export function repairMessage(plan: Extract<ReviewPlan, { status: "invalid" }>): string {
  const where = plan.line ? ` (linha ${plan.line})` : "";
  const source =
    plan.after.length > SOURCE_IN_MESSAGE_MAX ? `${plan.after.slice(0, SOURCE_IN_MESSAGE_MAX)}\n…` : plan.after;
  return [
    `O diagrama que você enviou não passou na validação do Mermaid${where}: ${plan.message}`,
    "Diagrama enviado:",
    source.trimEnd(),
    'Corrija o erro e responda de novo com um bloco <diagram mode="replace"> contendo o diagrama COMPLETO já corrigido.',
  ].join("\n");
}

/** The note shown when the repair did not work either: the open diagram stays as it was. */
export function giveUpNote(plan: Extract<ReviewPlan, { status: "invalid" }>): string {
  const where = plan.line ? ` na linha ${plan.line}` : "";
  return `A IA não conseguiu corrigir o erro${where}: ${plan.message} O diagrama aberto não foi alterado.`;
}
