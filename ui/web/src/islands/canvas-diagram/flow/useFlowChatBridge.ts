// React glue between the Flow editor and the Studio chat (EP-21.10). Window events are the only contract with the
// legacy chat. The chat never writes to the flow: an answer becomes a REVIEW the person accepts or discards, and an
// answer that cannot be applied is sent back to the model once, automatically. Decisions live in features/flow.
import { useReactFlow } from "@xyflow/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CANVAS_APPLY_EVENT,
  CANVAS_STATE_EVENT,
  CHAT_SEND_EVENT,
  errorSummary,
  flowGiveUpNote,
  nextFlowRepair,
  type RepairPhase,
  readFlowApplyEvent,
} from "../../../features/flow/chatBridge.ts";
import { placeReviewed } from "../../../features/flow/chatPlace.ts";
import { type FlowPlan, flowOutline, flowRepairMessage, planFlowReview } from "../../../features/flow/chatReview.ts";
import { loadElk } from "../../../features/flow/elkLoader.ts";
import type { FlowData } from "../../../features/flow/types.ts";
import { FIT } from "./fit.ts";
import type { FlowDoc } from "./useFlowDoc.ts";

const DEBOUNCE_MS = 200;
/** An unanswered repair request must not make a much later, unrelated invalid answer look like its retry. */
const REPAIR_WINDOW_MS = 120_000;
const STALE_NOTE =
  "O fluxo mudou enquanto a alteração da IA estava em revisão: peça de novo para revisar o fluxo atual.";

export type ReadyFlowPlan = Extract<FlowPlan, { status: "ready" }>;
/** `base` is the document the answer was planned against; `origin` the first attempt's error after an auto repair. */
export type FlowReview = ReadyFlowPlan & { base: FlowData; repair: boolean; origin?: string };

export interface FlowChat {
  review: FlowReview | null;
  /** The drawing the change would produce, positioned as accept would leave it; null while it is being prepared. */
  placed: FlowData | null;
  organize: boolean;
  repairing: string | null;
  giveUp: string;
  canUndo: boolean;
  setOrganize: (on: boolean) => void;
  accept: () => void;
  discard: () => void;
  undo: () => void;
  dismissGiveUp: () => void;
}

export function useFlowChatBridge(boardId: string, title: string, editor: FlowDoc): FlowChat {
  const flow = useReactFlow();
  const [review, setReview] = useState<FlowReview | null>(null);
  const [placed, setPlaced] = useState<FlowData | null>(null);
  // Off by default: accepting never moves what the person positioned.
  const [organize, setOrganize] = useState(false);
  const [repairing, setRepairing] = useState<string | null>(null);
  const [giveUp, setGiveUp] = useState("");
  const [applied, setApplied] = useState<FlowData | null>(null);
  const { latest } = editor;
  const live = useRef({ boardId, latest });
  live.current = { boardId, latest };
  const phase = useRef<{ value: RepairPhase; since: number; origin?: string }>({ value: "idle", since: 0 });
  const selected = editor.selection.node ?? "";

  // The chat reads the semantic graph from this state, debounced; positions never leave the editor.
  useEffect(() => {
    const timer = setTimeout(() => {
      const node = editor.doc.graph.nodes.find((n) => n.id === selected);
      const detail = {
        boardId,
        kind: "flow",
        title,
        selectedId: node?.id ?? "",
        selectedText: node?.label ?? "",
        outline: flowOutline(editor.doc),
      };
      window.dispatchEvent(new CustomEvent(CANVAS_STATE_EVENT, { detail }));
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [boardId, title, editor.doc, selected]);
  useEffect(() => () => void window.dispatchEvent(new CustomEvent(CANVAS_STATE_EVENT, { detail: null })), []);

  useEffect(() => {
    const onReply = (event: Event) => {
      const { boardId: id, latest: current } = live.current;
      const reply = readFlowApplyEvent((event as CustomEvent<unknown>).detail, id);
      if (!reply) return;
      if (Date.now() - phase.current.since > REPAIR_WINDOW_MS) phase.current = { value: "idle", since: 0 };
      const base = current();
      const plan = planFlowReview(base, reply.blocks, reply.explanation);
      const step = nextFlowRepair(phase.current.value, plan);
      if (plan.status === "ready") {
        const origin = phase.current.value === "repairing" ? phase.current.origin : undefined;
        const repair = phase.current.value === "repairing";
        phase.current = { value: "idle", since: 0 };
        setRepairing(null);
        setGiveUp("");
        setApplied(null);
        setReview({ ...plan, base, repair, ...(origin ? { origin } : {}) });
        return;
      }
      setReview(null);
      if (!step.ask) {
        phase.current = { value: "idle", since: 0 };
        setRepairing(null);
        setGiveUp(flowGiveUpNote(plan));
        return;
      }
      phase.current = { value: step.phase, since: Date.now(), origin: errorSummary(plan.errors) };
      setGiveUp("");
      setRepairing(errorSummary(plan.errors));
      const text = flowRepairMessage(plan);
      const displayText = "Correção automática: pedi à IA para corrigir o fluxo que ela enviou.";
      window.dispatchEvent(new CustomEvent(CHAT_SEND_EVENT, { detail: { boardId: id, text, displayText } }));
    };
    window.addEventListener(CANVAS_APPLY_EVENT, onReply);
    return () => window.removeEventListener(CANVAS_APPLY_EVENT, onReply);
  }, []);

  // Where the nodes would land, recomputed when the reorganize option flips; a late answer of a past review is dropped.
  useEffect(() => {
    setPlaced(null);
    if (!review) return;
    let current = true;
    void placeReviewed(review.after, organize, loadElk).then((doc) => current && setPlaced(doc));
    return () => {
      current = false;
    };
  }, [review, organize]);

  // The person edited the flow under review: the proposal was built on an older document, so it is dropped.
  useEffect(() => {
    if (review && editor.doc !== review.base) {
      setReview(null);
      setGiveUp(STALE_NOTE);
    }
  }, [review, editor.doc]);

  const accept = useCallback(() => {
    if (!review || !placed || review.unchanged) return;
    if (editor.apply(placed)) setApplied(placed);
    setReview(null);
    setTimeout(() => void flow.fitView({ ...FIT, duration: 200 }), 60);
  }, [review, placed, editor, flow]);

  // The undo offer stands only while the document is exactly what the chat produced (a later edit makes it moot).
  const canUndo = applied !== null && editor.doc === applied;
  const undo = useCallback(() => {
    if (applied !== null && live.current.latest() === applied) {
      editor.undo();
      setApplied(null);
    }
  }, [applied, editor]);

  // Ctrl+Z with the focus outside the canvas (the Accept button was just clicked and is gone): the canvas handles its
  // own focus, so a key it already took (defaultPrevented) or a text field is left alone.
  const offered = useRef<(() => void) | null>(null);
  offered.current = canUndo ? undo : null;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
      if (event.defaultPrevented || typing || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
      if (event.key.toLowerCase() !== "z" || !offered.current) return;
      event.preventDefault();
      offered.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return {
    review,
    placed,
    organize,
    repairing,
    giveUp,
    canUndo,
    setOrganize,
    accept,
    discard: () => setReview(null),
    undo,
    dismissGiveUp: () => setGiveUp(""),
  };
}
