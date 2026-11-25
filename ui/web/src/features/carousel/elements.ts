// Markup of the extra slide elements (EP-26.14). Text is escaped plain text; the type decides the shape. Pure: no DOM.
import { chromeOf } from "./chrome.ts";
import { esc } from "./sanitize.ts";
import type { CarouselData, Elemento } from "./types.ts";

const pad = (n: number): string => String(n).padStart(2, "0");

/** One element as HTML, or "" when hidden. `data-el` lets the inspector point the element out on the slide. */
export function elementHtml(data: CarouselData, i: number, el: Elemento): string {
  if (el.hidden) return "";
  const n = data.slides.length;
  const attr = `data-el="${esc(el.id)}"`;
  switch (el.tipo) {
    case "paginacao":
      return `<div class="s-el s-el-pagina" ${attr}>${chromeOf(data).pagina === "simples" ? `${i + 1}/${n}` : `${pad(i + 1)}/${pad(n)}`}</div>`;
    case "cta":
      return `<div class="s-el s-el-cta" ${attr}><span>${esc(el.conteudo.texto || "Saiba mais")}</span> <i class="fa-solid fa-arrow-right"></i></div>`;
    case "arroba":
      return `<div class="s-el s-el-arroba" ${attr}>@${esc(el.conteudo.texto || data.meta.handle)}</div>`;
    case "texto":
      return `<div class="s-el s-el-texto" ${attr}>${esc(el.conteudo.texto ?? "").replace(/\n/g, "<br>")}</div>`;
    case "codigo":
      return `<pre class="s-el s-el-codigo" ${attr}><code>${esc(el.conteudo.codigo ?? "")}</code></pre>`;
    case "loading":
      return `<div class="s-el s-el-loading" ${attr}><i style="width:${Math.round(((i + 1) / n) * 100)}%"></i></div>`;
    default:
      return "";
  }
}
