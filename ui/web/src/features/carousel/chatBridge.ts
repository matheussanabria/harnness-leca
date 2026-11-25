// Pure side of the carousel chat bridge. The island publishes its state as a compact roteiro (the same JSON format the
// model must answer with) and applies `<carrossel>` blocks the legacy bridge extracted. No DOM here.
import { briefingPrompt } from "./briefing.ts";
import { addCovers } from "./covers.ts";
import { normalize } from "./normalize.ts";
import { htmlToText } from "./sanitize.ts";
import type { CarouselData, Slide } from "./types.ts";

export const CANVAS_STATE_EVENT = "harness:canvas-state";
export const CANVAS_APPLY_EVENT = "harness:canvas-apply";
export const ROTEIRO_BUDGET = 8000;

/** "capas" (EP-26.06) only adds hook variations of the cover; it never touches the slides. */
export type CarouselBlockMode = "replace" | "slides" | "capas";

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
/** Parses a block body; the error message is in Portuguese for the editor notice. */
function parseBlock(block: CarouselBlock): { raw: Record<string, unknown> } | { error: string } {
  try {
    const parsed: unknown = JSON.parse(block.body.trim());
    return { raw: (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown> };
  } catch (e) {
    return { error: `O bloco <carrossel> não é um JSON válido: ${(e as Error).message}` };
  }
}

/** The last valid slides or replace block wins; every capas block (EP-26.06) then adds its covers on top. */
export function applyCarouselBlocks(data: CarouselData, blocks: CarouselBlock[]): ApplyResult {
  let error = "";
  let next = data;
  let applied = false;
  for (const block of [...blocks].reverse()) {
    if (block.mode === "capas") continue;
    const parsed = parseBlock(block);
    if ("error" in parsed) {
      error = parsed.error;
      continue;
    }
    if (!Array.isArray(parsed.raw.slides) || !parsed.raw.slides.length) {
      error = "O bloco <carrossel> não tem slides.";
      continue;
    }
    // `schema` is removed so the chat text is read as a roteiro (markdown-ish), never as stored HTML.
    const { schema: _ignored, ...roteiro } = parsed.raw;
    next =
      block.mode === "slides"
        ? { ...data, slides: normalize({ meta: data.meta, slides: roteiro.slides }).slides }
        : normalize(roteiro);
    applied = true;
    break;
  }
  for (const block of blocks.filter((b) => b.mode === "capas")) {
    const parsed = parseBlock(block);
    const capas = "raw" in parsed && Array.isArray(parsed.raw.capas) ? parsed.raw.capas : [];
    const withCovers = addCovers(next, capas, "chat");
    if (withCovers !== next) {
      next = withCovers;
      applied = true;
    } else if (!applied) error = "error" in parsed ? parsed.error : 'O bloco <carrossel mode="capas"> não tem capas.';
  }
  return { data: next, applied, error: applied ? "" : error };
}
