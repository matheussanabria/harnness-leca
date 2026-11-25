// Layers of a slide (EP-26.14): per-layer locks and extra elements (paging, CTA, @, text, code, loading bar), with the
// pure commands the inspector uses. Parts and their order live in chrome.ts; this file adds what the Atelier-style
// inspector needs on top. Pure: no DOM.
import { BODY_ORDER, bodyOrder, normalizeOrder } from "./chrome.ts";
import type { BodyPart, CarouselData, Elemento, ElementoTipo, Slide, SlidePart } from "./types.ts";

export const MAX_ELEMENTS = 12;
export const ELEMENT_TYPES: readonly ElementoTipo[] = Object.freeze([
  "paginacao",
  "cta",
  "arroba",
  "texto",
  "codigo",
  "loading",
]);
export const ELEMENT_INFO: Readonly<
  Record<ElementoTipo, { nome: string; icon: string; conteudo: Elemento["conteudo"] }>
> = Object.freeze({
  paginacao: { nome: "Paginação", icon: "fa-solid fa-list-ol", conteudo: {} },
  cta: { nome: "Botão CTA", icon: "fa-solid fa-bullhorn", conteudo: { texto: "Saiba mais" } },
  arroba: { nome: "@ do perfil", icon: "fa-solid fa-at", conteudo: { texto: "" } },
  texto: { nome: "Texto livre", icon: "fa-solid fa-font", conteudo: { texto: "Seu texto" } },
  codigo: { nome: "Código", icon: "fa-solid fa-code", conteudo: { codigo: "npm install" } },
  loading: { nome: "Barra de loading", icon: "fa-solid fa-bars-progress", conteudo: {} },
});
const PARTS: readonly SlidePart[] = Object.freeze([
  "topo",
  "icone",
  "titulo",
  "linha",
  "blocos",
  "texto",
  "chips",
  "rodape",
]);

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const cap = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const newId = (): string => `e${Math.random().toString(36).slice(2, 8)}`;

/** Known layer names only; undefined when nothing is locked. */
export function normalizeLocked(raw: unknown): SlidePart[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const parts = PARTS.filter((p) => raw.includes(p));
  return parts.length ? parts : undefined;
}

/** Stored elements: known types, text fields capped, at most twelve. */
export function normalizeElements(raw: unknown): Elemento[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw.slice(0, MAX_ELEMENTS * 4).flatMap((item): Elemento[] => {
    const r = obj(item);
    if (!ELEMENT_TYPES.includes(r.tipo as ElementoTipo)) return [];
    const tipo = r.tipo as ElementoTipo;
    const c = obj(r.conteudo);
    const conteudo: Elemento["conteudo"] = {};
    if (tipo === "codigo") conteudo.codigo = cap(c.codigo, 600);
    else if (tipo === "cta" || tipo === "texto" || tipo === "arroba")
      conteudo.texto = cap(c.texto, tipo === "texto" ? 300 : 60);
    const el: Elemento = { id: /^[\w-]{1,24}$/.test(cap(r.id, 24)) ? cap(r.id, 24) : newId(), tipo, conteudo };
    if (r.hidden === true) el.hidden = true;
    if (r.locked === true) el.locked = true;
    return [el];
  });
  return list.length ? list.slice(0, MAX_ELEMENTS) : undefined;
}

export const isLocked = (slide: Slide, part: SlidePart): boolean => !!slide.travadas?.includes(part);

/** Applies `fn` to slide `i`; when it changes nothing the same document comes back (no needless history step). */
function mapSlide(data: CarouselData, i: number, fn: (s: Slide) => Slide): CarouselData {
  const current = data.slides[i];
  if (!current) return data;
  const next = fn(current);
  return next === current ? data : { ...data, slides: data.slides.map((s, k) => (k === i ? next : s)) };
}

/** Locks or unlocks one layer of slide `i`. */
export function toggleLocked(data: CarouselData, i: number, part: SlidePart): CarouselData {
  return mapSlide(data, i, (s) => {
    const now = s.travadas ?? [];
    const next = now.includes(part) ? now.filter((p) => p !== part) : [...now, part];
    const { travadas: _old, ...rest } = s;
    return next.length ? { ...rest, travadas: next } : rest;
  });
}

/** Moves a body part to the position of another one (drag and drop); locked layers neither move nor get displaced. */
export function reorderBody(data: CarouselData, i: number, from: BodyPart, to: BodyPart): CarouselData {
  return mapSlide(data, i, (s) => {
    if (from === to || isLocked(s, from) || isLocked(s, to)) return s;
    const order = [...bodyOrder(s)];
    const a = order.indexOf(from);
    const b = order.indexOf(to);
    if (a < 0 || b < 0) return s;
    order.splice(b, 0, ...order.splice(a, 1));
    const { ordem: _old, ...rest } = s;
    const ordem = normalizeOrder(order);
    return ordem ? { ...rest, ordem } : rest;
  });
}

/** Up (-1) or down (+1) among the body parts; a locked layer neither moves nor is displaced. */
export function moveBody(data: CarouselData, i: number, part: BodyPart, delta: -1 | 1): CarouselData {
  const slide = data.slides[i];
  if (!slide) return data;
  const order = bodyOrder(slide);
  const to = order[order.indexOf(part) + delta];
  return to ? reorderBody(data, i, part, to) : data;
}

export function addElement(data: CarouselData, i: number, tipo: ElementoTipo): CarouselData {
  return mapSlide(data, i, (s) => {
    const list = s.elementos ?? [];
    if (list.length >= MAX_ELEMENTS) return s;
    return { ...s, elementos: [...list, { id: newId(), tipo, conteudo: { ...ELEMENT_INFO[tipo].conteudo } }] };
  });
}

function mapElements(data: CarouselData, i: number, fn: (list: Elemento[]) => Elemento[]): CarouselData {
  return mapSlide(data, i, (s) => {
    const next = fn(s.elementos ?? []);
    const { elementos: _old, ...rest } = s;
    return next.length ? { ...rest, elementos: next } : rest;
  });
}

export function removeElement(data: CarouselData, i: number, id: string): CarouselData {
  const removed = mapElements(data, i, (l) => l.filter((e) => e.id !== id || e.locked));
  const slide = removed.slides[i];
  if (removed === data || !slide?.estilos?.[`el:${id}`]) return removed;
  // Its look goes with it (EP-26.16).
  const { [`el:${id}`]: _gone, ...left } = slide.estilos;
  const { estilos: _old, ...rest } = slide;
  return mapSlide(removed, i, () => (Object.keys(left).length ? { ...rest, estilos: left } : rest));
}

export function updateElement(data: CarouselData, i: number, id: string, conteudo: Elemento["conteudo"]): CarouselData {
  return mapElements(data, i, (l) =>
    l.map((e) => (e.id === id && !e.locked ? { ...e, conteudo: { ...e.conteudo, ...conteudo } } : e)),
  );
}

export const toggleElementHidden = (data: CarouselData, i: number, id: string): CarouselData =>
  mapElements(data, i, (l) => l.map((e) => (e.id === id && !e.locked ? { ...e, hidden: !e.hidden || undefined } : e)));

export const toggleElementLocked = (data: CarouselData, i: number, id: string): CarouselData =>
  mapElements(data, i, (l) => l.map((e) => (e.id === id ? { ...e, locked: !e.locked || undefined } : e)));

/** Moves an element up or down, or onto the place of another one (drag); locked elements stay where they are. */
export function moveElement(data: CarouselData, i: number, id: string, to: number | string): CarouselData {
  return mapElements(data, i, (list) => {
    const a = list.findIndex((e) => e.id === id);
    const b = typeof to === "string" ? list.findIndex((e) => e.id === to) : a + to;
    if (a < 0 || b < 0 || b >= list.length || a === b || list[a]?.locked || list[b]?.locked) return list;
    const next = [...list];
    next.splice(b, 0, ...next.splice(a, 1));
    return next;
  });
}

export const bodyPartNames: readonly BodyPart[] = BODY_ORDER;
