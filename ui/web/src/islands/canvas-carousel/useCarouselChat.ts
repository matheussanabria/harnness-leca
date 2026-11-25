// React glue between the carousel editor and the legacy chat (ui/public/js/modules/canvas-chat-carousel.js).
// Window events are the only contract: the island publishes its roteiro, the bridge sends back `<carrossel>` blocks.
import { useEffect, useRef } from "react";
import {
  applyCarouselBlocks,
  CANVAS_APPLY_EVENT,
  CANVAS_STATE_EVENT,
  type CarouselBlock,
  carouselStatePayload,
} from "../../features/carousel/chatBridge.ts";
import type { CarouselData } from "../../features/carousel/types.ts";

const DEBOUNCE_MS = 250;

interface Options {
  boardId: string;
  title: string;
  data: CarouselData;
  index: number;
  /** Business-profile summary sent with the roteiro (EP-26.02); "" when there is no profile. */
  profile: string;
  applyExternal: (next: CarouselData) => void;
  onError: (message: string) => void;
}

/** A malformed event is ignored as a whole instead of applying half of it. */
function readBlocks(detail: unknown, boardId: string): CarouselBlock[] | null {
  const raw = (detail && typeof detail === "object" ? detail : {}) as Record<string, unknown>;
  if (raw.boardId !== boardId || raw.kind !== "carousel" || !Array.isArray(raw.blocks)) return null;
  const blocks: CarouselBlock[] = [];
  for (const value of raw.blocks) {
    const b = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    if ((b.mode !== "replace" && b.mode !== "slides" && b.mode !== "capas") || typeof b.body !== "string") return null;
    blocks.push({ mode: b.mode, body: b.body });
  }
  return blocks;
}

export function useCarouselChat({ boardId, title, data, index, profile, applyExternal, onError }: Options): void {
  const latest = useRef({ boardId, data, applyExternal, onError });
  latest.current = { boardId, data, applyExternal, onError };

  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent(CANVAS_STATE_EVENT, { detail: carouselStatePayload(data, boardId, title, index, profile) }),
      );
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [data, boardId, title, index, profile]);

  useEffect(() => () => void window.dispatchEvent(new CustomEvent(CANVAS_STATE_EVENT, { detail: null })), []);

  useEffect(() => {
    const onApply = (event: Event) => {
      const current = latest.current;
      const blocks = readBlocks((event as CustomEvent<unknown>).detail, current.boardId);
      if (!blocks?.length) return;
      const result = applyCarouselBlocks(current.data, blocks);
      if (result.applied) current.applyExternal(result.data);
      else if (result.error) current.onError(result.error);
    };
    window.addEventListener(CANVAS_APPLY_EVENT, onApply);
    return () => window.removeEventListener(CANVAS_APPLY_EVENT, onApply);
  }, []);
}
