// Contrast part of the automatic review (EP-26.05): measured on the painted slides, so it covers every template, the
// brand palette and manual colour changes alike. Slides with a background image are skipped (the veil varies).
import { contrast } from "./brand.ts";
import type { Finding } from "./review.ts";

const TEXT_MIN = 4.5;
const HARD_MIN = 3;

/** "rgb(1, 2, 3)" or "rgba(1, 2, 3, 1)" to "#010203"; null when transparent or unreadable. */
export function cssColorToHex(value: string): string | null {
  const m = value.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/i);
  if (!m) return null;
  if (m[4] !== undefined && Number(m[4]) < 1) return null;
  return `#${[m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, "0")).join("")}`;
}

const PARTS: Array<[string, string]> = [
  [".s-titulo", "Título"],
  [".s-texto", "Texto"],
  [".s-titulo .hl, .s-texto .hl", "Destaque"],
];

/** Findings for every slide card under `root` (cards carry data-slide-index and hold one .slide). */
export function contrastFindings(root: ParentNode, view: Pick<Window, "getComputedStyle"> = window): Finding[] {
  const out: Finding[] = [];
  for (const card of Array.from(root.querySelectorAll<HTMLElement>("[data-slide-index]"))) {
    const slide = card.querySelector<HTMLElement>(".slide");
    const index = Number(card.dataset.slideIndex);
    if (!slide || slide.classList.contains("com-img") || !Number.isInteger(index)) continue;
    const bg = cssColorToHex(view.getComputedStyle(slide).backgroundColor);
    if (!bg) continue;
    for (const [selector, label] of PARTS) {
      const el = slide.querySelector<HTMLElement>(selector);
      if (!el) continue;
      if (!el.textContent?.trim()) continue;
      const style = view.getComputedStyle(el);
      const fg = cssColorToHex(style.color);
      if (!fg) continue;
      // Some templates paint the highlight as a marker: then the text sits on the marker, not on the slide.
      const ratio = contrast(fg, cssColorToHex(style.backgroundColor) ?? bg);
      if (ratio >= TEXT_MIN) continue;
      out.push({
        slide: index,
        code: "contraste",
        severity: ratio < HARD_MIN ? "erro" : "aviso",
        message: `${label} com contraste ${ratio.toFixed(1)}:1 (mínimo 4,5:1): troque a cor ou use o modelo "Marca do perfil".`,
      });
    }
  }
  return out;
}
