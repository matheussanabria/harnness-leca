// Slide markup, ported from the Carrossel MVP `montarSlide`, as a pure string so the same JSON gives the same slide
// on screen, in the PNG export and in tests. Text fields are already sanitized HTML (normalize.ts); everything else
// is escaped here. Classes match slides.css (`.slide.tpl-<id>.<claro|escuro>.tipo-<tipo>`).
import { ensureContrast } from "./brand.ts";
import { baseHtml, bodyOrder, isHidden, topHtml } from "./chrome.ts";
import { elementHtml } from "./elements.ts";
import { estiloCss, styled } from "./estilo.ts";
import { isLocked } from "./layers.ts";
import { esc } from "./sanitize.ts";
import { FORMATS, findTemplate } from "./templates.ts";
import type { BodyPart, CarouselData, Slide, SlidePart } from "./types.ts";

export interface RenderOptions {
  /** Adds contenteditable and data-campo to the text fields. */
  editable?: boolean;
  /** Turns a stored asset file name into a URL. */
  assetUrl?: (file: string) => string;
}

export const slideHeight = (data: CarouselData): number => (FORMATS[data.meta.formato] ?? FORMATS["3:4"]).h;
export const slideWidth = (data: CarouselData): number => (FORMATS[data.meta.formato] ?? FORMATS["3:4"]).w;
/** Extra class only for the formats added in EP-26.11, so the older ones render exactly as before. */
const formatClass = (data: CarouselData): string =>
  data.meta.formato === "9:16" ? " fmt-vertical" : data.meta.formato === "16:9" ? " fmt-wide" : "";

/** Background of slide `i`: explicit, dark under an image, else the template cover tone, alternating when asked. */
export function themeOf(data: CarouselData, i: number): "claro" | "escuro" {
  const slide = data.slides[i] as Slide;
  const cover = findTemplate(data.meta.template).capa;
  if (slide.tema !== "auto") return slide.tema;
  if (slide.imagem) return "escuro";
  const other = cover === "claro" ? "escuro" : "claro";
  return data.meta.alternar ? (i % 2 === 0 ? cover : other) : cover;
}

/**
 * Highlight colour. A colour the user chose is kept as is (the review flags it when it fails): `destaqueClaro` on
 * light slides, and on dark slides any `destaque` other than the template default. The defaults are adjusted until
 * they reach 4.5:1 on the template background: the light-slide one darkens, the dark-slide one lightens.
 */
export function highlightOf(data: CarouselData, i: number): string {
  const { destaque, destaqueClaro } = data.meta;
  const tpl = findTemplate(data.meta.template);
  const slide = data.slides[i] as Slide;
  const hex = /^#[0-9a-f]{6}$/i.test(destaque);
  if (themeOf(data, i) === "claro" && !slide.imagem) {
    if (destaqueClaro) return destaqueClaro;
    return hex ? ensureContrast(destaque, tpl.claroBg) : destaque;
  }
  return hex && !slide.imagem && destaque.toLowerCase() === tpl.destaque
    ? ensureContrast(destaque, tpl.escuroBg)
    : destaque;
}

export const iconHtmlClass = (icon: string): string =>
  (/\bfa-(solid|regular)\b/.test(icon) ? icon : `fa-solid ${icon}`).replace(/[^\w\s-]/g, "");

const alignMargin = (a: string): string =>
  a === "center" ? "margin-left:auto;margin-right:auto" : a === "right" ? "margin-left:auto" : "";

function blocksHtml(slide: Slide, ce: string): string {
  if (!slide.blocos.length) return "";
  const items = slide.blocos.map((b, k) => {
    const icon =
      slide.layout === "riscados"
        ? '<i class="fa-solid fa-xmark"></i>'
        : b.icone
          ? `<i class="${iconHtmlClass(b.icone)}"></i>`
          : `<b>${k + 1}</b>`;
    const text =
      b.texto || ce ? `<div class="b-txt" data-campo="blocos.${k}.texto" data-ph="" ${ce}>${b.texto}</div>` : "";
    return `<div class="b-item"><span class="b-ic">${icon}</span><div><div class="b-tit" data-campo="blocos.${k}.titulo" data-ph="Item" ${ce}>${b.titulo}</div>${text}</div></div>`;
  });
  return `<div class="s-blocos lay-${esc(slide.layout)}" style="--n:${slide.blocos.length}">${items.join("")}</div>`;
}

/** Class list of the slide root. */
export function slideClass(data: CarouselData, i: number): string {
  const s = data.slides[i] as Slide;
  return `slide tpl-${esc(data.meta.template)} ${themeOf(data, i)} tipo-${s.tipo}${s.imagem ? " com-img" : ""}${data.meta.rodape ? "" : " sem-rodape"}${formatClass(data)}`;
}

/** Inner markup of slide `i` (the root element carries `slideClass` and the `--h` / `--hl` variables). */
export function slideInnerHtml(data: CarouselData, i: number, options: RenderOptions = {}): string {
  const s = data.slides[i] as Slide;
  const editable = options.editable ? 'contenteditable="true" spellcheck="false"' : "";
  // A locked layer is not editable on the slide (EP-26.14).
  const ceOf = (part: SlidePart): string => (isLocked(s, part) ? "" : editable);
  const image = s.imagem && options.assetUrl ? options.assetUrl(s.imagem) : "";
  // The look of a layer (EP-26.16) goes on the first tag of that layer; without it the markup is unchanged.
  const look = (id: string, html: string): string => styled(html, estiloCss(s.estilos?.[id]));
  const top = look("topo", topHtml(data, i));
  const icon = s.icone ? `<div class="s-icone"><i class="${iconHtmlClass(s.icone)}"></i></div>` : "";
  const titleSize = `calc(var(--ts)*${s.tamanho.titulo}${s.tipo === "capa" ? "*1.12" : ""})`;
  const title = `<h2 class="s-titulo" data-campo="titulo" data-ph="Título" ${ceOf("titulo")} style="text-align:${s.alinhamento.titulo};font-size:${titleSize}">${s.titulo}</h2>`;
  const line = `<div class="s-linha" style="${alignMargin(s.alinhamento.titulo)}"></div>`;
  const text = `<div class="s-texto" data-campo="texto" data-ph="Texto" ${ceOf("texto")} style="text-align:${s.alinhamento.texto};font-size:calc(var(--xs)*${s.tamanho.texto})">${s.texto}</div>`;
  const chips = s.chips.length
    ? `<div class="s-chips">${s.chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>`
    : "";
  const base = look("rodape", baseHtml(data, i));
  const img = image
    ? `<div class="s-img" style="background-image:url('${esc(image)}')"></div><div class="s-veu"></div>`
    : "";
  const parts: Record<BodyPart, string> = {
    icone: look("icone", icon),
    titulo: look("titulo", title),
    linha: look("linha", line),
    blocos: look("blocos", blocksHtml(s, ceOf("blocos"))),
    texto: look("texto", text),
    chips: look("chips", chips),
  };
  const body = bodyOrder(s)
    .map((p) => (isHidden(s, p) ? "" : parts[p]))
    .join("");
  const extras = (s.elementos ?? []).map((el) => look(`el:${el.id}`, elementHtml(data, i, el))).join("");
  return `${img}${top}<div class="s-corpo">${body}${extras}</div>${base}`;
}

const BRAND_VARS = ["--bg", "--fg", "--fg2", "--ft", "--fb"] as const;

/** Template "marca": palette colours and fonts as inline variables (they win over the .tpl-marca fallbacks). */
function brandVariables(el: HTMLElement, data: CarouselData, i: number): void {
  const p = data.meta.template === "marca" ? data.meta.paleta : undefined;
  if (!p) {
    for (const v of BRAND_VARS) el.style.removeProperty(v);
    return;
  }
  const t = p[themeOf(data, i)];
  const values = [t.bg, t.fg, t.fg2, `"${p.ft}"`, `"${p.fb}"`];
  BRAND_VARS.forEach((v, k) => {
    el.style.setProperty(v, values[k] as string);
  });
}

/** Applies class and variables to a slide root element and fills it. */
export function paintSlide(el: HTMLElement, data: CarouselData, i: number, options: RenderOptions = {}): HTMLElement {
  el.className = slideClass(data, i);
  el.style.setProperty("--h", `${slideHeight(data)}px`);
  el.style.setProperty("--w", `${slideWidth(data)}px`);
  el.style.setProperty("--hl", highlightOf(data, i));
  brandVariables(el, data, i);
  el.innerHTML = slideInnerHtml(data, i, options);
  return el;
}
