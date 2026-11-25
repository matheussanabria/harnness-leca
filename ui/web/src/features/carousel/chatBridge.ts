// Pure side of the carousel chat bridge. The island publishes its state as a compact roteiro (the same JSON format the
// model must answer with) and applies `<carrossel>` blocks the legacy bridge extracted. No DOM here.
import { briefingPrompt } from "./briefing.ts";
import { normalize } from "./normalize.ts";
import { htmlToText } from "./sanitize.ts";
import type { CarouselData, Slide } from "./types.ts";

export const CANVAS_STATE_EVENT = "harness:canvas-state";
export const CANVAS_APPLY_EVENT = "harness:canvas-apply";
export const ROTEIRO_BUDGET = 8000;

export type CarouselBlockMode = "replace" | "slides";

export interface CarouselBlock {
  mode: CarouselBlockMode;
  body: string;
}

export interface CarouselState {
  boardId: string;
  kind: "carousel";
  title: string;
  selectedId: string;
  selectedText: string;
  outline: string;
}

/** Field HTML back to roteiro text: highlight to `*x*`, bold to `**x**`, line breaks kept. */
export function htmlToRoteiro(html: string): string {
  const marked = String(html ?? "")
    .replace(/<span class="hl"[^>]*>([\s\S]*?)<\/span>/g, "*$1*")
    .replace(/<b>([\s\S]*?)<\/b>/g, "**$1**");
  return htmlToText(marked).trim();
}

function slideRoteiro(s: Slide): Record<string, unknown> {
  const out: Record<string, unknown> = { tipo: s.tipo, titulo: htmlToRoteiro(s.titulo) };
  if (s.texto) out.texto = htmlToRoteiro(s.texto);
  if (s.tag) out.tag = s.tag;
  if (s.icone) out.icone = s.icone;
  if (s.chips.length) out.chips = s.chips;
  if (s.blocos.length) {
    out.layout = s.layout;
    out.blocos = s.blocos.map((b) => ({
      ...(b.icone ? { icone: b.icone } : {}),
      titulo: htmlToRoteiro(b.titulo),
      ...(b.texto ? { texto: htmlToRoteiro(b.texto) } : {}),
    }));
  }
  return out;
}

/** The carousel as a roteiro JSON for the prompt (images stay out; long carousels are cut at the budget). */
export function roteiroJson(data: CarouselData, budget = ROTEIRO_BUDGET): string {
  const { titulo, handle, marca, template, formato, legenda } = data.meta;
  const text = JSON.stringify({
    meta: { titulo, handle, marca, template, formato, legenda },
    slides: data.slides.map(slideRoteiro),
  });
  return text.length > budget ? `${text.slice(0, budget)}…(cortado)` : text;
}

/** Profile summary and briefing go before the roteiro, so the bridge sends all of it and resends on any change. */
function outlineWith(context: string[], roteiro: string): string {
  const head = context.filter(Boolean).join("\n\n");
  return head ? `${head}\n\nRoteiro atual (JSON):\n${roteiro}` : roteiro;
}

/** `profile` is the business-profile summary (profilePrompt); it goes before the roteiro so the bridge sends both. */
export function carouselStatePayload(
  data: CarouselData,
  boardId: string,
  title: string,
  index: number,
  profile = "",
): CarouselState {
  const slide = data.slides[index];
  return {
    boardId,
    kind: "carousel",
    title,
    selectedId: slide?.id ?? "",
    selectedText: slide ? `slide ${index + 1}: ${htmlToText(slide.titulo).slice(0, 80)}` : "",
    outline: outlineWith([profile, briefingPrompt(data.meta.briefing)], roteiroJson(data)),
  };
}

export interface ApplyResult {
  data: CarouselData;
  applied: boolean;
  error: string;
}

/** Applies the last block whose JSON parses; `slides` keeps the current brand, `replace` takes the whole roteiro. */
export function applyCarouselBlocks(data: CarouselData, blocks: CarouselBlock[]): ApplyResult {
  let error = "";
  for (const block of [...blocks].reverse()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(block.body.trim());
    } catch (e) {
      error = `O bloco <carrossel> não é um JSON válido: ${(e as Error).message}`;
      continue;
    }
    const raw = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
    if (!Array.isArray(raw.slides) || !raw.slides.length) {
      error = "O bloco <carrossel> não tem slides.";
      continue;
    }
    // `schema` is removed so the chat text is read as a roteiro (markdown-ish), never as stored HTML.
    const { schema: _ignored, ...roteiro } = raw;
    if (block.mode === "slides") {
      const next = normalize({ meta: data.meta, slides: roteiro.slides });
      return { data: { ...data, slides: next.slides }, applied: true, error: "" };
    }
    return { data: normalize(roteiro), applied: true, error: "" };
  }
  return { data, applied: false, error };
}
