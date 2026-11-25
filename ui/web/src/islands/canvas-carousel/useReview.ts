// Automatic review of the open carousel (EP-26.05): text checks on every change, contrast measured on the painted
// slides a moment later (after the cards repaint). The chat request is handed to the legacy chat as a prefill event.
import { type RefObject, useEffect, useMemo, useState } from "react";
import { countBySlide, type Finding, reviewCarousel, reviewPrompt } from "../../features/carousel/review.ts";
import { contrastFindings } from "../../features/carousel/reviewContrast.ts";
import type { CarouselData } from "../../features/carousel/types.ts";

/** Same name as CHAT_PREFILL_EVENT in ui/public/js/modules/canvas-chat-carousel.js (islands and legacy share no modules). */
export const CHAT_PREFILL_EVENT = "harness:chat-prefill";
const CONTRAST_DELAY_MS = 400;

export interface ReviewState {
  findings: Finding[];
  counts: Record<number, number>;
  askChat: () => void;
}

export function useReview(
  data: CarouselData | null,
  profile: unknown,
  root: RefObject<HTMLElement | null>,
): ReviewState {
  const text = useMemo(() => (data ? reviewCarousel(data, profile) : []), [data, profile]);
  const [contrast, setContrast] = useState<Finding[]>([]);

  useEffect(() => {
    if (!data) return;
    const timer = setTimeout(() => setContrast(root.current ? contrastFindings(root.current) : []), CONTRAST_DELAY_MS);
    return () => clearTimeout(timer);
  }, [data, root]);

  const findings = useMemo(() => [...text, ...contrast].sort((a, b) => a.slide - b.slide), [text, contrast]);
  const counts = useMemo(() => countBySlide(findings), [findings]);
  const askChat = () => {
    if (data)
      window.dispatchEvent(new CustomEvent(CHAT_PREFILL_EVENT, { detail: { text: reviewPrompt(data, findings) } }));
  };
  return { findings, counts, askChat };
}
