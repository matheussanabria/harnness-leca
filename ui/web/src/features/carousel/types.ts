// Carousel document (kind "carousel", data.schema "carousel@1"). Same shape as the Carrossel MVP roteiro
// (schema/carrossel.schema.json); text fields hold sanitized inline HTML once normalized.

export type SlideType = "capa" | "conteudo" | "cta";
export type SlideTheme = "auto" | "claro" | "escuro";
export type BlockLayout = "" | "lista" | "riscados" | "colunas" | "linha";
export type Align = "left" | "center" | "right";
export type FormatId = "3:4" | "4:5" | "1:1" | "9:16" | "16:9";

export interface Block {
  icone: string;
  titulo: string;
  texto: string;
}

export interface Slide {
  id: string;
  tipo: SlideType;
  tema: SlideTheme;
  tag: string;
  titulo: string;
  texto: string;
  icone: string;
  chips: string[];
  layout: BlockLayout;
  blocos: Block[];
  /** Canvas asset file name (`<sha256>.<ext>`) of the background image, or null. */
  imagem: string | null;
  alinhamento: { titulo: Align; texto: Align };
  tamanho: { titulo: number; texto: number };
  /** Parts hidden on this slide only (EP-26.10). */
  ocultar?: SlidePart[];
  /** Order of the body parts on this slide (EP-26.10); absent means the MVP order. */
  ordem?: BodyPart[];
  /** Locked layers of this slide (EP-26.14): no move, no hide, no inline edit, no point-out. */
  travadas?: SlidePart[];
  /** Extra elements of the slide (EP-26.14): paging, CTA, @, text, code, loading bar. Drawn after the body parts. */
  elementos?: Elemento[];
  /** Look of each layer (EP-26.16), keyed by part name or "el:<id>"; only layers with changes are stored. */
  estilos?: Record<string, EstiloCamada>;
}

/** Per-layer look of one slide (EP-26.16). Every field is optional; absent means the template decides. Lengths in px. */
export interface EstiloCamada {
  /** Offset from the automatic position, and rotation in degrees. */
  x?: number;
  y?: number;
  rot?: number;
  /** Fixed size; absent means automatic. */
  w?: number;
  h?: number;
  /** Which side of the slide the box sits on (needs a width smaller than the slide). */
  caixa?: Align;
  /** Padding and margin: top, right, bottom, left. */
  pad?: [number, number, number, number];
  mar?: [number, number, number, number];
  /** Space between the children (blocks, tags). */
  gap?: number;
  fonte?: string;
  tam?: number;
  peso?: number;
  alinh?: Align | "justify";
  caixaTexto?: "none" | "uppercase" | "lowercase" | "capitalize";
  deco?: "none" | "underline" | "line-through";
  entrelinha?: number;
  espaco?: number;
  cor?: string;
  opac?: number;
  raio?: number;
  fundo?: string;
  contornoCor?: string;
  contornoEsp?: number;
}

export type ElementoTipo = "paginacao" | "cta" | "arroba" | "texto" | "codigo" | "loading";

/** An extra layer of one slide; `conteudo` holds only the text fields its type uses (texto or codigo). */
export interface Elemento {
  id: string;
  tipo: ElementoTipo;
  conteudo: { texto?: string; codigo?: string };
  hidden?: boolean;
  locked?: boolean;
}

/** Element that can fill a top or bottom slot of the slide (EP-26.10). */
export type ChromeSlot = "marca" | "handle" | "data" | "tag" | "pagina" | "progresso" | "deslize" | "vazio";
export type SlidePart = "topo" | "icone" | "titulo" | "linha" | "blocos" | "texto" | "chips" | "rodape";
/** Parts inside the slide body, whose order can change. */
export type BodyPart = Exclude<SlidePart, "topo" | "rodape">;

/** Layout of the fixed elements; absent means the Carrossel MVP default. */
export interface SlideChrome {
  /** "auto": brand, @handle, date, with the tag taking the right slot when the slide has one. */
  topo: "auto" | [ChromeSlot, ChromeSlot, ChromeSlot];
  rodape: [ChromeSlot, ChromeSlot, ChromeSlot];
  progresso: "pontos" | "barra" | "segmentos";
  pagina: "fracao" | "simples";
  deslizeTexto: string;
  finalTexto: string;
}

import type { Briefing } from "./briefing.ts";

export interface BrandTone {
  bg: string;
  fg: string;
  fg2: string;
}

export interface BrandPalette {
  claro: BrandTone;
  escuro: BrandTone;
  /** Highlight on dark and on light slides, already contrast-checked. */
  hl: string;
  hlClaro: string;
  /** Title and body fonts, always one of the local slide fonts. */
  ft: string;
  fb: string;
}

/** Alternative cover (EP-26.06); title and text are sanitized HTML, like the slides. */
export interface CoverVariant {
  id: string;
  angulo?: string;
  titulo: string;
  texto: string;
  origem: "chat" | "molde" | "anterior";
  criada: string;
  usadaEm?: string;
}

/** One publication of the carousel (EP-26.08), typed from the Instagram insights. */
export interface Publication {
  id: string;
  data: string;
  capa: string;
  angulo?: string;
  estrutura?: string;
  alcance: number;
  salvamentos: number;
  compartilhamentos: number;
  comentarios: number;
  conversas: number;
  /** Hours spent producing it: the time-based acquisition cost of the sales guide. */
  horas?: number;
  notas: string;
}

export interface CarouselMeta {
  titulo: string;
  handle: string;
  marca: string;
  data: string;
  template: string;
  formato: FormatId;
  /** Named destination (EP-26.11): post, reels, tiktok, thumbnail, video...; sets the export resolution. */
  destino?: string;
  destaque: string;
  destaqueClaro?: string;
  /** Brand palette of the "marca" template (EP-26.02), built from the business profile. */
  paleta?: BrandPalette;
  /** Briefing of this carousel (EP-26.03): funnel stage, awareness, angle, structure, CTA and goal. */
  briefing?: Briefing;
  /** Up to five hook variations of the cover (EP-26.06). */
  capas?: CoverVariant[];
  /** Results of each publication (EP-26.08). */
  publicacoes?: Publication[];
  /** Slot layout of the fixed elements (EP-26.10). */
  elementos?: SlideChrome;
  alternar: boolean;
  rodape: boolean;
  legenda: string;
}

export interface CarouselData {
  schema: "carousel@1";
  meta: CarouselMeta;
  slides: Slide[];
}

export interface CarouselSummary {
  id: string;
  kind: string;
  title: string;
  rev: number;
  updatedAt: string;
}

export interface CarouselBoard extends CarouselSummary {
  data: CarouselData | Record<string, never>;
}

/** Editable text paths inside a slide: "titulo", "texto", "blocos.<k>.titulo", "blocos.<k>.texto". */
export type FieldPath = string;
