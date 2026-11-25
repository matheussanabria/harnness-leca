// Pure, immutable edits of a carousel. Every editor action goes through one of these, so history and autosave see
// a new document reference per step.

import type { Briefing } from "./briefing.ts";
import { blankSlide, MAX_SLIDES, uid } from "./normalize.ts";
import { sanitizeHtml } from "./sanitize.ts";
import { DESTINATIONS, findTemplate } from "./templates.ts";
import type { CarouselData, CarouselMeta, FieldPath, Slide } from "./types.ts";

const clampIndex = (data: CarouselData, i: number): number => Math.max(0, Math.min(data.slides.length - 1, i));

function withSlides(data: CarouselData, slides: Slide[]): CarouselData {
  return { ...data, slides };
}

export function addSlide(data: CarouselData, after: number): { data: CarouselData; index: number } {
  if (data.slides.length >= MAX_SLIDES) return { data, index: after };
  const index = clampIndex(data, after) + 1;
  const slides = [...data.slides];
  slides.splice(index, 0, blankSlide());
  return { data: withSlides(data, slides), index };
}

export function duplicateSlide(data: CarouselData, i: number): { data: CarouselData; index: number } {
  if (data.slides.length >= MAX_SLIDES) return { data, index: i };
  const at = clampIndex(data, i);
  const copy: Slide = { ...structuredClone(data.slides[at] as Slide), id: uid() };
  const slides = [...data.slides];
  slides.splice(at + 1, 0, copy);
  return { data: withSlides(data, slides), index: at + 1 };
}

export function removeSlide(data: CarouselData, i: number): { data: CarouselData; index: number } {
  if (data.slides.length < 2) return { data, index: i };
  const at = clampIndex(data, i);
  const slides = data.slides.filter((_, k) => k !== at);
  return { data: withSlides(data, slides), index: Math.min(at, slides.length - 1) };
}

export function moveSlide(data: CarouselData, i: number, delta: number): { data: CarouselData; index: number } {
  const j = i + delta;
  if (j < 0 || j >= data.slides.length) return { data, index: i };
  const slides = [...data.slides];
  [slides[i], slides[j]] = [slides[j] as Slide, slides[i] as Slide];
  return { data: withSlides(data, slides), index: j };
}

export function setMeta(data: CarouselData, patch: Partial<CarouselMeta>): CarouselData {
  const meta = { ...data.meta, ...patch };
  if (typeof patch.handle === "string") meta.handle = patch.handle.replace(/^@/, "");
  return { ...data, meta };
}

/** Switching template also takes its highlight colour, as in the MVP (the light variant is dropped). */
export function setTemplate(data: CarouselData, id: string): CarouselData {
  const tpl = findTemplate(id);
  const { destaqueClaro: _dropped, ...meta } = data.meta;
  // The brand palette is kept when leaving "marca", so coming back restores its contrast-safe highlights.
  if (tpl.id === "marca" && meta.paleta)
    return {
      ...data,
      meta: { ...meta, template: tpl.id, destaque: meta.paleta.hl, destaqueClaro: meta.paleta.hlClaro },
    };
  return { ...data, meta: { ...meta, template: tpl.id, destaque: tpl.destaque } };
}

export function updateSlide(data: CarouselData, i: number, patch: Partial<Slide>): CarouselData {
  const at = clampIndex(data, i);
  return withSlides(
    data,
    data.slides.map((s, k) => (k === at ? { ...s, ...patch } : s)),
  );
}

/** Writes edited HTML into "titulo", "texto" or "blocos.<k>.<titulo|texto>", sanitized. */
export function setField(data: CarouselData, i: number, path: FieldPath, html: string): CarouselData {
  const slide = data.slides[clampIndex(data, i)] as Slide;
  const value = sanitizeHtml(html);
  if (path === "titulo" || path === "texto") return updateSlide(data, i, { [path]: value });
  const match = /^blocos\.(\d+)\.(titulo|texto)$/.exec(path);
  const k = Number(match?.[1]);
  if (!match || !slide.blocos[k]) return data;
  const blocos = slide.blocos.map((b, idx) => (idx === k ? { ...b, [match[2] as string]: value } : b));
  return updateSlide(data, i, { blocos });
}

/** Font size step of the format bar (8 percent up or down, kept between 0.5 and 2). */
export function resize(data: CarouselData, i: number, field: "titulo" | "texto", up: boolean): CarouselData {
  const slide = data.slides[clampIndex(data, i)] as Slide;
  const next = Math.max(0.5, Math.min(2, +(slide.tamanho[field] * (up ? 1.08 : 0.926)).toFixed(3)));
  return updateSlide(data, i, { tamanho: { ...slide.tamanho, [field]: next } });
}

export function align(
  data: CarouselData,
  i: number,
  field: "titulo" | "texto",
  value: "left" | "center" | "right",
): CarouselData {
  const slide = data.slides[clampIndex(data, i)] as Slide;
  return updateSlide(data, i, { alinhamento: { ...slide.alinhamento, [field]: value } });
}

/** Replaces the slides and keeps the brand (meta), as the chat `mode="slides"` asks. */
/** Stores (or clears) the briefing; the chat prompt picks it up from meta. */
export function setBriefing(data: CarouselData, briefing: Briefing | undefined): CarouselData {
  const { briefing: _old, ...meta } = data.meta;
  return { ...data, meta: briefing ? { ...meta, briefing } : meta };
}

export function replaceSlides(data: CarouselData, next: CarouselData): CarouselData {
  return { ...data, slides: next.slides };
}

/** Named destination (EP-26.11): sets the format and remembers the destination for the export size. */
export function setDestination(data: CarouselData, id: string): CarouselData {
  const d = DESTINATIONS.find((x) => x.id === id);
  return d ? { ...data, meta: { ...data.meta, formato: d.formato, destino: d.id } } : data;
}
