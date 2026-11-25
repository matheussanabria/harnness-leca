// Per-layer look (EP-26.16): position, size, layout, typography, appearance, fill and outline of one layer of one slide.
// Pure: no DOM. Stored values are cleaned (known keys, clamped numbers, hex colours, listed fonts), so a stored style
// can never put anything but plain CSS values on the slide.
import { isLocked } from "./layers.ts";
import type { Align, CarouselData, EstiloCamada, Slide, SlidePart } from "./types.ts";

export const FONTS: readonly string[] = Object.freeze([
  "system-ui",
  "Inter",
  "Georgia",
  "Times New Roman",
  "Arial",
  "Courier New",
  "monospace",
]);
const WEIGHTS = [300, 400, 500, 600, 700, 800, 900];
const ALIGNS = ["left", "center", "right", "justify"];
const CASES = ["none", "uppercase", "lowercase", "capitalize"];
const DECOS = ["none", "underline", "line-through"];
const SIDES = ["left", "center", "right"];

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const num = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 10) / 10 : undefined;
const hex = (v: unknown): string | undefined =>
  typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
const pick = <T extends string | number>(v: unknown, list: readonly (string | number)[]): T | undefined =>
  list.includes(v as string | number) ? (v as T) : undefined;
const box = (v: unknown, max: number): [number, number, number, number] | undefined => {
  if (!Array.isArray(v) || v.length !== 4) return undefined;
  const n = v.map((x) => num(x, 0, max));
  return n.every((x) => x !== undefined) && n.some((x) => x) ? (n as [number, number, number, number]) : undefined;
};

/** Cleans one style; undefined when nothing valid is left. */
export function normalizeEstilo(raw: unknown): EstiloCamada | undefined {
  const r = obj(raw);
  const e: EstiloCamada = {};
  const set = <K extends keyof EstiloCamada>(k: K, v: EstiloCamada[K] | undefined) => {
    if (v !== undefined) e[k] = v;
  };
  set("x", num(r.x, -2000, 2000));
  set("y", num(r.y, -2000, 2000));
  set("rot", num(r.rot, -360, 360));
  set("w", num(r.w, 8, 4000));
  set("h", num(r.h, 8, 4000));
  set("caixa", pick<Align>(r.caixa, SIDES));
  set("pad", box(r.pad, 400));
  set("mar", box(r.mar, 400));
  set("gap", num(r.gap, 0, 200));
  set("fonte", pick<string>(r.fonte, FONTS));
  set("tam", num(r.tam, 8, 400));
  set("peso", pick<number>(r.peso, WEIGHTS) as number | undefined);
  set("alinh", pick<Align | "justify">(r.alinh, ALIGNS));
  set("caixaTexto", pick<NonNullable<EstiloCamada["caixaTexto"]>>(r.caixaTexto, CASES));
  set("deco", pick<NonNullable<EstiloCamada["deco"]>>(r.deco, DECOS));
  set("entrelinha", num(r.entrelinha, 0.5, 3));
  set("espaco", num(r.espaco, -10, 40));
  set("cor", hex(r.cor));
  set("opac", num(r.opac, 0, 100));
  set("raio", num(r.raio, 0, 500));
  set("fundo", hex(r.fundo));
  set("contornoCor", hex(r.contornoCor));
  set("contornoEsp", num(r.contornoEsp, 0, 40));
  return Object.keys(e).length ? e : undefined;
}

const PART_IDS: readonly string[] = ["topo", "icone", "titulo", "linha", "blocos", "texto", "chips", "rodape"];

/** Stored styles: only known layers (a part, or an element the slide still has), each one cleaned. */
export function normalizeEstilos(
  raw: unknown,
  elementIds: readonly string[],
): Record<string, EstiloCamada> | undefined {
  const r = obj(raw);
  const out: Record<string, EstiloCamada> = {};
  for (const key of Object.keys(r)) {
    const known = PART_IDS.includes(key) || (key.startsWith("el:") && elementIds.includes(key.slice(3)));
    const style = known ? normalizeEstilo(r[key]) : undefined;
    if (style) out[key] = style;
  }
  return Object.keys(out).length ? out : undefined;
}

const px = (n: number): string => `${n}px`;
const sides = (v: [number, number, number, number]): string => v.map(px).join(" ");

/** The CSS declarations of one style, without a trailing semicolon; "" when there is nothing to say. */
export function estiloCss(e: EstiloCamada | undefined): string {
  if (!e) return "";
  const css: string[] = [];
  const move = e.x || e.y ? `translate(${px(e.x ?? 0)},${px(e.y ?? 0)})` : "";
  const turn = e.rot ? `rotate(${e.rot}deg)` : "";
  if (move || turn) css.push(`transform:${[move, turn].filter(Boolean).join(" ")}`);
  if (e.w !== undefined) css.push(`width:${px(e.w)};max-width:none;box-sizing:border-box`);
  if (e.h !== undefined) css.push(`height:${px(e.h)};box-sizing:border-box`);
  if (e.caixa) {
    if (e.w === undefined) css.push("width:fit-content;max-width:100%");
    css.push(
      e.caixa === "center"
        ? "margin-left:auto;margin-right:auto"
        : e.caixa === "right"
          ? "margin-left:auto;margin-right:0"
          : "margin-left:0;margin-right:auto",
    );
  }
  if (e.mar) css.push(`margin:${sides(e.mar)}`);
  if (e.pad) css.push(`padding:${sides(e.pad)};box-sizing:border-box`);
  if (e.gap !== undefined) css.push(`gap:${px(e.gap)}`);
  if (e.fonte) css.push(`font-family:${e.fonte === "monospace" ? "monospace" : `"${e.fonte}",system-ui,sans-serif`}`);
  if (e.tam !== undefined) css.push(`font-size:${px(e.tam)}`);
  if (e.peso !== undefined) css.push(`font-weight:${e.peso}`);
  if (e.alinh) css.push(`text-align:${e.alinh}`);
  if (e.caixaTexto) css.push(`text-transform:${e.caixaTexto}`);
  if (e.deco) css.push(`text-decoration:${e.deco}`);
  if (e.entrelinha !== undefined) css.push(`line-height:${e.entrelinha}`);
  if (e.espaco !== undefined) css.push(`letter-spacing:${px(e.espaco)}`);
  if (e.cor) css.push(`color:${e.cor}`);
  if (e.opac !== undefined) css.push(`opacity:${e.opac / 100}`);
  if (e.raio !== undefined) css.push(`border-radius:${px(e.raio)}`);
  if (e.fundo) css.push(`background:${e.fundo}`);
  if (e.contornoEsp) css.push(`border:${px(e.contornoEsp)} solid ${e.contornoCor ?? "currentColor"}`);
  else if (e.contornoCor) css.push(`border:2px solid ${e.contornoCor}`);
  return css.join(";");
}

/** Adds declarations to the first tag of a piece of markup; they come last, so they win over the template's. */
export function styled(html: string, css: string): string {
  if (!css || !html) return html;
  const m = /^<([a-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/i.exec(html);
  if (!m) return html;
  const attrs = m[2] ?? "";
  const next = /\sstyle="[^"]*"/.test(attrs)
    ? attrs.replace(/(\sstyle=")([^"]*)"/, (_all, a: string, s: string) => `${a}${s.replace(/;?\s*$/, "")};${css}"`)
    : `${attrs} style="${css}"`;
  return `<${m[1]}${next}>${html.slice(m[0].length)}`;
}

const layerIdOk = (slide: Slide, id: string): boolean =>
  id.startsWith("el:")
    ? !(slide.elementos ?? []).find((el) => el.id === id.slice(3))?.locked &&
      !!(slide.elementos ?? []).some((el) => el.id === id.slice(3))
    : PART_IDS.includes(id) && !isLocked(slide, id as SlidePart);

/** Changes the look of a layer; a field set to undefined goes back to automatic. A locked layer is left alone. */
export function setEstilo(
  data: CarouselData,
  i: number,
  id: string,
  patch: { [K in keyof EstiloCamada]?: EstiloCamada[K] | undefined },
): CarouselData {
  const slide = data.slides[i];
  if (!slide || !layerIdOk(slide, id)) return data;
  const merged = normalizeEstilo({ ...slide.estilos?.[id], ...patch, ...undefinedKeys(patch) });
  const before = JSON.stringify(slide.estilos?.[id] ?? null);
  if (JSON.stringify(merged ?? null) === before) return data;
  const estilos = { ...slide.estilos };
  if (merged) estilos[id] = merged;
  else delete estilos[id];
  const { estilos: _old, ...rest } = slide;
  const next: Slide = Object.keys(estilos).length ? { ...rest, estilos } : rest;
  return { ...data, slides: data.slides.map((s, k) => (k === i ? next : s)) };
}

/** Keys the patch sets to undefined must lose their old value, which the spread above would keep. */
function undefinedKeys(patch: Raw): Raw {
  const gone: Raw = {};
  for (const k of Object.keys(patch)) if (patch[k] === undefined) gone[k] = null;
  return gone;
}

/** Back to automatic: drops the whole style of a layer. */
export function resetEstilo(data: CarouselData, i: number, id: string): CarouselData {
  const slide = data.slides[i];
  if (!slide?.estilos?.[id] || !layerIdOk(slide, id)) return data;
  const { [id]: _gone, ...left } = slide.estilos;
  const { estilos: _old, ...rest } = slide;
  const next: Slide = Object.keys(left).length ? { ...rest, estilos: left } : rest;
  return { ...data, slides: data.slides.map((s, k) => (k === i ? next : s)) };
}
