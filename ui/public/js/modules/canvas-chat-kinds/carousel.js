// @ts-check
// Carousel kind of the canvas chat (EP-26.01). Rules, parser and the prefill event live in canvas-chat-carousel.js.
import { CAROUSEL_REMINDER, CAROUSEL_RULES, extractCarouselBlocks } from "../canvas-chat-carousel.js";
import { INLINE_ONLY } from "./shared.js";

/** @type {import("./shared.js").ChatKind} */
export const carouselKind = {
  tag: "carrossel",
  replacing: "replace",
  texts: {
    rules: `${CAROUSEL_RULES}\n${INLINE_ONLY}`,
    reminder: `${CAROUSEL_REMINDER} ${INLINE_ONLY}`,
    current: "Carrossel atual",
    changed: "O carrossel mudou",
    selected: "slide aberto",
  },
  extract: extractCarouselBlocks,
  toast: () => "Carrossel recebido do chat",
};