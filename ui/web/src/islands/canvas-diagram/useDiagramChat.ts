// React glue between the Mermaid editor and the Studio chat (EP-21.05). Window events are the only contract with the
// legacy chat. The chat never touches the diagram: an answer becomes a REVIEW the person accepts or discards, and an
// answer that does not validate is sent back to the model once, automatically. All decisions are in features/diagram.
import { useCallback, useEffect, useRef, useState } from "react";
import { CANVAS_APPLY_EVENT, CANVAS_STATE_EVENT, readApplyEvent } from "../../features/diagram/chatBlocks.ts";
import {
  giveUpNote,
  nextRepairPhase,
  planReview,
  type RepairPhase,
  type ReviewPlan,
  repairMessage,
} from "../../features/diagram/chatReview.ts";
import { validateDiagram } from "../../features/diagram/validate.ts";

export const CHAT_SEND_EVENT = "harness:chat-send";
const DEBOUNCE_MS = 200;
const OUTLINE_CAP = 8000;
/** An unanswered repair request must not make a much later, unrelated invalid answer look like its retry. */
const REPAIR_WINDOW_MS = 120_000;

export type ReadyReview = Extract<ReviewPlan, { status: "ready" }> & { origin?: string };
export interface RepairingNote {
  message: string;
  line?: number;
}

export interface DiagramChat {
  review: ReadyReview | null;
  repairing: RepairingNote | null;
  giveUp: string;
  canUndo: boolean;
  accept: () => void;
  discard: () => void;
  undo: () => void;
  dismissGiveUp: () => void;
}

interface Options {
  boardId: string;
  title: string;
  source: string;
  /** Puts new text in the editor and saves it. */
  onApply: (next: string) => void;
}

const asOutline = (source: string): string =>
  source.length > OUTLINE_CAP ? `${source.slice(0, OUTLINE_CAP)}\n%% (diagrama truncado para o chat)` : source;

export function useDiagramChat({ boardId, title, source, onApply }: Options): DiagramChat {
  const [review, setReview] = useState<ReadyReview | null>(null);
  const [repairing, setRepairing] = useState<RepairingNote | null>(null);
  const [giveUp, setGiveUp] = useState("");
  const [undoTo, setUndoTo] = useState<{ before: string; after: string } | null>(null);
  const latest = useRef({ boardId, source, onApply });
  latest.current = { boardId, source, onApply };
  const phase = useRef<{ value: RepairPhase; since: number; origin?: string }>({ value: "idle", since: 0 });

  // The chat reads the diagram from this state, debounced; leaving the editor clears it.
  useEffect(() => {
    const timer = setTimeout(() => {
      const detail = { boardId, kind: "diagram", title, selectedId: "", selectedText: "", outline: asOutline(source) };
      window.dispatchEvent(new CustomEvent(CANVAS_STATE_EVENT, { detail }));
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [boardId, title, source]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent(CANVAS_STATE_EVENT, { detail: null })), []);

  useEffect(() => {
    const onReply = async (event: Event) => {
      const { boardId: id, source: current } = latest.current;
      const reply = readApplyEvent((event as CustomEvent<unknown>).detail, id);
      if (!reply) return;
      if (Date.now() - phase.current.since > REPAIR_WINDOW_MS) phase.current = { value: "idle", since: 0 };
      const plan = await planReview(current, reply, validateDiagram, phase.current.value);
      const step = nextRepairPhase(phase.current.value, plan);
      if (plan.status === "ready") {
        const origin = phase.current.value === "repairing" ? phase.current.origin : undefined;
        phase.current = { value: "idle", since: 0 };
        setRepairing(null);
        setGiveUp("");
        setReview({ ...plan, ...(origin ? { origin } : {}) });
        return;
      }
      setReview(null);
      if (!step.ask) {
        phase.current = { value: "idle", since: 0 };
        setRepairing(null);
        setGiveUp(giveUpNote(plan));
        return;
      }
      phase.current = { value: step.phase, since: Date.now(), origin: plan.message };
      setGiveUp("");
      setRepairing({ message: plan.message, ...(plan.line ? { line: plan.line } : {}) });
      const text = repairMessage(plan);
      const displayText = "Correção automática: pedi à IA para corrigir o erro de sintaxe do diagrama.";
      window.dispatchEvent(new CustomEvent(CHAT_SEND_EVENT, { detail: { boardId: id, text, displayText } }));
    };
    window.addEventListener(CANVAS_APPLY_EVENT, onReply);
    return () => window.removeEventListener(CANVAS_APPLY_EVENT, onReply);
  }, []);

  const accept = useCallback(() => {
    if (!review) return;
    const before = latest.current.source;
    latest.current.onApply(review.after);
    setUndoTo({ before, after: review.after });
    setReview(null);
  }, [review]);

  // Undo only while the text is still exactly what the chat produced: a manual edit makes it moot.
  const canUndo = undoTo !== null && undoTo.after === source;
  const undo = useCallback(() => {
    if (undoTo && undoTo.after === latest.current.source) {
      latest.current.onApply(undoTo.before);
      setUndoTo(null);
    }
  }, [undoTo]);

  useEffect(() => {
    if (!canUndo) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [canUndo, undo]);

  return {
    review,
    repairing,
    giveUp,
    canUndo,
    accept,
    discard: () => setReview(null),
    undo,
    dismissGiveUp: () => setGiveUp(""),
  };
}
