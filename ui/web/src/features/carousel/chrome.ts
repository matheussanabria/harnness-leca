// Slide chrome (EP-26.10): the fixed elements around the content (brand, @handle, date, tag, page number, progress,
// swipe hint) as three slots on top and three at the bottom, any element in any slot. The default reproduces the
// Carrossel MVP layout byte for byte (tests/fixtures/carousel/render-baseline.json). Pure: no DOM.
import { esc } from "./sanitize.ts";
import type { BodyPart, CarouselData, ChromeSlot, Slide, SlideChrome, SlidePart } from "./types.ts";

export const SLOTS: readonly ChromeSlot[] = Object.freeze([
  "marca",
  "handle",
  "data",
  "tag",
  "pagina",
  "progresso",
  "deslize",
  "vazio",
]);
export const PROGRESS = Object.freeze(["pontos", "barra", "segmentos"] as const);
export const PARTS: readonly SlidePart[] = Object.freeze([
  "topo",
  "icone",
  "titulo",
  "linha",
  "blocos",
  "texto",
  "chips",
  "rodape",
]);
export const BODY_ORDER: readonly BodyPart[] = Object.freeze(["icone", "titulo", "linha", "blocos", "texto", "chips"]);

export const DEFAULT_CHROME: Readonly<SlideChrome> = Object.freeze({
  topo: "auto",
  rodape: ["pagina", "progresso", "deslize"] as [ChromeSlot, ChromeSlot, ChromeSlot],
  progresso: "pontos",
  pagina: "fracao",
  deslizeTexto: "ARRASTA",
  finalTexto: "SALVE",
});

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const slot = (v: unknown): ChromeSlot => (SLOTS.includes(v as ChromeSlot) ? (v as ChromeSlot) : "vazio");
const three = (v: unknown): [ChromeSlot, ChromeSlot, ChromeSlot] | null =>
  Array.isArray(v) && v.length === 3 ? [slot(v[0]), slot(v[1]), slot(v[2])] : null;
const label = (v: unknown, fallback: string): string =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, 24) : fallback;

/** Stored chrome, or undefined when it is the default (so documents stay as small as before). */
export function normalizeChrome(raw: unknown): SlideChrome | undefined {
  if (raw === undefined || raw === null) return undefined;
  const r = obj(raw);
  const c: SlideChrome = {
    topo: three(r.topo) ?? "auto",
    rodape: three(r.rodape) ?? [...DEFAULT_CHROME.rodape],
    progresso: PROGRESS.includes(r.progresso as never) ? (r.progresso as SlideChrome["progresso"]) : "pontos",
    pagina: r.pagina === "simples" ? "simples" : "fracao",
    deslizeTexto: label(r.deslizeTexto, DEFAULT_CHROME.deslizeTexto),
    finalTexto: label(r.finalTexto, DEFAULT_CHROME.finalTexto),
  };
  return JSON.stringify(c) === JSON.stringify(DEFAULT_CHROME) ? undefined : c;
}

export const chromeOf = (data: CarouselData): SlideChrome => data.meta.elementos ?? DEFAULT_CHROME;

/** Per-slide hidden parts, known names only. */
export function normalizeHidden(raw: unknown): SlidePart[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const parts = PARTS.filter((p) => raw.includes(p));
  return parts.length ? parts : undefined;
}

export const isHidden = (slide: Slide, part: SlidePart): boolean => !!slide.ocultar?.includes(part);

/** A stored order must name every body part once; anything else (or the default) gives undefined. */
export function normalizeOrder(raw: unknown): BodyPart[] | undefined {
  if (!Array.isArray(raw) || raw.length !== BODY_ORDER.length) return undefined;
  if (!BODY_ORDER.every((p) => raw.includes(p))) return undefined;
  return raw.join() === BODY_ORDER.join() ? undefined : (raw as BodyPart[]);
}

export const bodyOrder = (slide: Slide): readonly BodyPart[] => slide.ordem ?? BODY_ORDER;

/** Moves a body part up (-1) or down (+1) on slide `i`. */
export function moveBodyPart(data: CarouselData, i: number, part: BodyPart, delta: -1 | 1): CarouselData {
  const slides = data.slides.map((s, k) => {
    if (k !== i) return s;
    const order = [...bodyOrder(s)];
    const at = order.indexOf(part);
    const to = at + delta;
    if (at < 0 || to < 0 || to >= order.length) return s;
    [order[at], order[to]] = [order[to] as BodyPart, part];
    const { ordem: _old, ...rest } = s;
    const ordem = normalizeOrder(order);
    return ordem ? { ...rest, ordem } : rest;
  });
  return { ...data, slides };
}

const pad = (n: number): string => String(n).padStart(2, "0");

function progressHtml(c: SlideChrome, i: number, n: number): string {
  if (c.progresso === "barra")
    return `<span class="s-prog s-prog-barra"><i style="width:${Math.round(((i + 1) / n) * 100)}%"></i></span>`;
  if (c.progresso === "segmentos")
    return `<span class="s-prog s-prog-seg">${Array.from({ length: n }, (_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</span>`;
  return `<span class="s-dots">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</span>`;
}

function slotHtml(name: ChromeSlot, data: CarouselData, i: number): string {
  const c = chromeOf(data);
  const m = data.meta;
  const s = data.slides[i] as Slide;
  const n = data.slides.length;
  switch (name) {
    case "marca":
      return `<span>${esc(m.marca)}</span>`;
    case "handle":
      return `<span>@${esc(m.handle)}</span>`;
    case "data":
      return `<span>${esc(m.data)}</span>`;
    case "tag":
      return s.tag ? `<span class="s-tag">${esc(s.tag)}</span>` : "<span></span>";
    case "pagina":
      return `<span>${c.pagina === "simples" ? `${i + 1}/${n}` : `${pad(i + 1)}/${pad(n)}`}</span>`;
    case "progresso":
      return progressHtml(c, i, n);
    case "deslize": {
      const next =
        i < n - 1
          ? `${esc(c.deslizeTexto)} <i class="fa-solid fa-arrow-right"></i>`
          : `${esc(c.finalTexto)} <i class="fa-regular fa-bookmark"></i>`;
      return `<span class="s-arrasta">${next}</span>`;
    }
    default:
      return "<span></span>";
  }
}

/** Top bar: "auto" is the MVP rule (the tag takes the right slot and empties the left one). */
export function topHtml(data: CarouselData, i: number): string {
  const s = data.slides[i] as Slide;
  if (isHidden(s, "topo")) return "";
  const c = chromeOf(data);
  const slots: ChromeSlot[] =
    c.topo === "auto" ? (s.tag ? ["vazio", "handle", "tag"] : ["marca", "handle", "data"]) : c.topo;
  return `<div class="s-top">${slots.map((x) => slotHtml(x, data, i)).join("")}</div>`;
}

export function baseHtml(data: CarouselData, i: number): string {
  const s = data.slides[i] as Slide;
  if (isHidden(s, "rodape")) return "";
  return `<div class="s-base">${chromeOf(data)
    .rodape.map((x) => slotHtml(x, data, i))
    .join("")}</div>`;
}

/** Stores a new chrome; the default is dropped from the document instead of stored. */
export function setChrome(data: CarouselData, next: SlideChrome): CarouselData {
  const elementos = normalizeChrome(next);
  const { elementos: _old, ...meta } = data.meta;
  return { ...data, meta: elementos ? { ...meta, elementos } : meta };
}

/** Shows or hides one part on slide `i` only. */
export function toggleHidden(data: CarouselData, i: number, part: SlidePart): CarouselData {
  const slides = data.slides.map((s, k) => {
    if (k !== i) return s;
    const current = s.ocultar ?? [];
    const ocultar = current.includes(part) ? current.filter((p) => p !== part) : [...current, part];
    const { ocultar: _old, ...rest } = s;
    return ocultar.length ? { ...rest, ocultar } : rest;
  });
  return { ...data, slides };
}
