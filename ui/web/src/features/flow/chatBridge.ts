// Contract between the Flow editor and the Studio chat (EP-21.10): the window events, the defensive reader of the apply
// event and the repair policy. Pure. A malformed block invalidates the whole event: half an answer is never reviewed.
import type { FlowBlock } from "./chatBlocks.ts";
import type { FlowPlan } from "./chatReview.ts";

export const CANVAS_APPLY_EVENT = "harness:canvas-apply";
export const CANVAS_STATE_EVENT = "harness:canvas-state";
export const CHAT_SEND_EVENT = "harness:chat-send";

export interface FlowApplyEvent {
  blocks: FlowBlock[];
  /** What the model said around the blocks, shown next to the list of changes. */
  explanation: string;
}

export function readFlowApplyEvent(detail: unknown, boardId: string): FlowApplyEvent | null {
  if (typeof detail !== "object" || detail === null) return null;
  const raw = detail as Record<string, unknown>;
  if (raw.boardId !== boardId || raw.kind !== "flow" || !Array.isArray(raw.blocks) || raw.blocks.length === 0)
    return null;
  const blocks: FlowBlock[] = [];
  for (const value of raw.blocks) {
    if (typeof value !== "object" || value === null) return null;
    const block = value as Record<string, unknown>;
    if ((block.mode !== "replace" && block.mode !== "merge") || typeof block.body !== "string") return null;
    blocks.push({ mode: block.mode, body: block.body });
  }
  return { blocks, explanation: typeof raw.explanation === "string" ? raw.explanation : "" };
}

export type RepairPhase = "idle" | "repairing";

/**
 * One automatic repair per answer: the first invalid answer asks the model again, a second invalid one in a row gives
 * up and the person only sees a note. Any valid answer resets the policy.
 */
export function nextFlowRepair(phase: RepairPhase, plan: FlowPlan): { phase: RepairPhase; ask: boolean } {
  if (plan.status === "ready") return { phase: "idle", ask: false };
  return phase === "idle" ? { phase: "repairing", ask: true } : { phase: "idle", ask: false };
}

const SHOWN_ERRORS = 3;

/** The problems in one line, for the strip that says the repair was requested. */
export const errorSummary = (errors: string[]): string => errors.slice(0, SHOWN_ERRORS).join(" ");

/** The note shown when the repair did not work either: the open flow stays as it was. */
export const flowGiveUpNote = (plan: Extract<FlowPlan, { status: "invalid" }>): string =>
  `A IA não conseguiu corrigir o fluxo: ${errorSummary(plan.errors)} O fluxo aberto não foi alterado.`;
