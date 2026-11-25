// Turns any roteiro (MVP JSON, chat answer, stored document, plain text with ---) into a valid CarouselData.
// A stored document (schema "carousel@1") already holds HTML and is only sanitized; a roteiro is markdown-ish text.
import { normalizePalette } from "./brand.ts";
import { normalizeBriefing } from "./briefing.ts";
import { normalizeChrome, normalizeHidden, normalizeOrder } from "./chrome.ts";
import { normalizeCovers } from "./covers.ts";
import { normalizeEstilos } from "./estilo.ts";
import { normalizeElements, normalizeLocked } from "./layers.ts";
import { normalizePublications } from "./results.ts";
import { roteiroToHtml, sanitizeHtml } from "./sanitize.ts";
import { DESTINATIONS, findTemplate, isFormat, TEMPLATES } from "./templates.ts";
import type { Align, Block, BlockLayout, CarouselData, CarouselMeta, Slide, SlideTheme, SlideType } from "./types.ts";

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
export const MAX_SLIDES = 30;
const LAYOUTS: BlockLayout[] = ["lista", "riscados", "colunas", "linha"];
const TYPES: SlideType[] = ["capa", "conteudo", "cta"];
const THEMES: SlideTheme[] = ["auto", "claro", "escuro"];
const ALIGNS: Align[] = ["left", "center", "right"];
const HEX = /^#[0-9a-f]{3,8}$/i;
const ASSET = /^[0-9a-f]{64}\.(png|jpg|gif|webp)$/;

export const currentMonth = (date = new Date()): string => `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
export const uid = (): string => Math.random().toString(36).slice(2, 9);

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const str = (v: unknown, max = 400): string => (typeof v === "string" ? v : v == null ? "" : String(v)).slice(0, max);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;
const size = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(2, Math.max(0.5, n)) : 1;
};
/** Font Awesome class list only ("fa-code", "fa-regular fa-bookmark"). */
export const iconClass = (v: unknown): string => (/^[\w\s-]{0,60}$/.test(str(v)) ? str(v).trim() : "");

export function blankSlide(tipo: SlideType = "conteudo"): Slide {
  return {
    id: uid(),
    tipo,
    tema: "auto",
    tag: "",
    titulo: "",
    texto: "",
    icone: "",
    chips: [],
    layout: "",
    blocos: [],
    imagem: null,
    alinhamento: { titulo: "left", texto: "left" },
    tamanho: { titulo: 1, texto: 1 },
  };
}

function normalizeMeta(raw: Raw): CarouselMeta {
  const tpl = findTemplate(str(raw.template));
  const destaque = HEX.test(str(raw.destaque)) ? str(raw.destaque) : tpl.destaque;
  const meta: CarouselMeta = {
    titulo: str(raw.titulo, 120) || "Carrossel",
    handle: str(raw.handle, 60).replace(/^@/, "") || "seuperfil",
    marca: str(raw.marca, 80) || "Powered by sua marca",
    data: str(raw.data, 40) || currentMonth(),
    template: TEMPLATES.some((t) => t.id === raw.template) ? str(raw.template) : tpl.id,
    formato: isFormat(raw.formato) ? raw.formato : "3:4",
    destaque,
    alternar: raw.alternar !== false,
    rodape: raw.rodape !== false,
    legenda: str(raw.legenda, 2200),
  };
  if (HEX.test(str(raw.destaqueClaro))) meta.destaqueClaro = str(raw.destaqueClaro);
  const paleta = normalizePalette(raw.paleta);
  if (paleta) meta.paleta = paleta;
  const briefing = normalizeBriefing(raw.briefing);
  if (briefing) meta.briefing = briefing;
  const capas = normalizeCovers(raw.capas);
  if (capas.length) meta.capas = capas;
  const publicacoes = normalizePublications(raw.publicacoes);
  if (publicacoes.length) meta.publicacoes = publicacoes;
  if (DESTINATIONS.some((d) => d.id === raw.destino && d.formato === meta.formato)) meta.destino = str(raw.destino);
  const elementos = normalizeChrome(raw.elementos);
  if (elementos) meta.elementos = elementos;
  return meta;
}

function normalizeSlide(raw: Raw, index: number, stored: boolean): Slide {
  const html = stored ? (v: unknown) => sanitizeHtml(str(v, 4000)) : (v: unknown) => roteiroToHtml(str(v, 4000));
  const tipo = pick(raw.tipo, TYPES, index === 0 ? "capa" : "conteudo");
  const itens = Array.isArray(raw.itens) ? raw.itens : null;
  const list = Array.isArray(raw.blocos) ? raw.blocos : itens && raw.layout ? itens : null;
  const blocos: Block[] = (list ?? [])
    .slice(0, 8)
    .map((b) =>
      typeof b === "string"
        ? { icone: "", titulo: html(b), texto: "" }
        : { icone: iconClass(obj(b).icone), titulo: html(obj(b).titulo), texto: html(obj(b).texto) },
    );
  const listText = itens && !raw.layout ? itens.map((x, k) => `${k + 1}. ${str(x)}`).join("\n") : "";
  const align = obj(raw.alinhamento);
  const ctaCenter = tipo === "cta" && !raw.alinhamento ? "center" : "left";
  const imagem = str(raw.imagem, 80);
  const ocultar = normalizeHidden(raw.ocultar);
  const ordem = normalizeOrder(raw.ordem);
  const travadas = normalizeLocked(raw.travadas);
  const elementos = normalizeElements(raw.elementos);
  const estilos = normalizeEstilos(
    raw.estilos,
    (elementos ?? []).map((el) => el.id),
  );
  return {
    ...(ocultar ? { ocultar } : {}),
    ...(ordem ? { ordem } : {}),
    ...(travadas ? { travadas } : {}),
    ...(elementos ? { elementos } : {}),
    ...(estilos ? { estilos } : {}),
    id: /^[\w-]{1,40}$/.test(str(raw.id)) ? str(raw.id) : uid(),
    tipo,
    tema: pick(raw.tema, THEMES, "auto"),
    tag: str(raw.tag, 60),
    titulo: html(raw.titulo),
    texto: html(raw.texto ?? raw.subtitulo ?? listText),
    icone: iconClass(raw.icone),
    chips: Array.isArray(raw.chips) ? raw.chips.slice(0, 12).map((c) => str(c, 40)) : [],
    layout: blocos.length ? pick(raw.layout, LAYOUTS, "lista") : "",
    blocos,
    imagem: ASSET.test(imagem) ? imagem : null,
    alinhamento: { titulo: pick(align.titulo, ALIGNS, ctaCenter), texto: pick(align.texto, ALIGNS, ctaCenter) },
    tamanho: { titulo: size(obj(raw.tamanho).titulo ?? 1), texto: size(obj(raw.tamanho).texto ?? 1) },
  };
}

/** Normalizes untrusted input into a carousel with at least one slide and at most MAX_SLIDES. */
export function normalize(input: unknown): CarouselData {
  const raw = obj(input);
  const stored = raw.schema === "carousel@1";
  const list = (Array.isArray(raw.slides) ? raw.slides : []).slice(0, MAX_SLIDES).map(obj);
  const slides = list.map((s, i) => normalizeSlide(s, i, stored));
  if (!slides.length) {
    slides.push({
      ...blankSlide("capa"),
      titulo: 'Seu título com <span class="hl">destaque</span>',
      texto: "Subtítulo da capa",
    });
  }
  return { schema: "carousel@1", meta: normalizeMeta(obj(raw.meta)), slides };
}

/** Plain text roteiro: one slide per block separated by a `---` line; first line is the title. */
export function textToRoteiro(text: string): { slides: Raw[] } {
  const blocks = String(text ?? "")
    .split(/^\s*---+\s*$/m)
    .map((b) => b.trim())
    .filter(Boolean);
  return {
    slides: blocks.map((block, i) => {
      const [first = "", ...rest] = block.split("\n");
      const tipo = i === 0 ? "capa" : i === blocks.length - 1 && blocks.length > 2 ? "cta" : "conteudo";
      return { tipo, titulo: first.replace(/^#+\s*/, ""), texto: rest.join("\n").trim() };
    }),
  };
}

/** Reads what the user pasted in the import dialog: JSON roteiro or plain text. Throws on broken JSON. */
export function parseImport(text: string): CarouselData {
  const trimmed = String(text ?? "").trim();
  return normalize(trimmed.startsWith("{") ? JSON.parse(trimmed) : textToRoteiro(trimmed));
}
