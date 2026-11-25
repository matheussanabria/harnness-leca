// Carousel document (kind "carousel", data.schema "carousel@1"). Same shape as the Carrossel MVP roteiro
// (schema/carrossel.schema.json); text fields hold sanitized inline HTML once normalized.

export type SlideType = "capa" | "conteudo" | "cta";
export type SlideTheme = "auto" | "claro" | "escuro";
export type BlockLayout = "" | "lista" | "riscados" | "colunas" | "linha";
export type Align = "left" | "center" | "right";
export type FormatId = "3:4" | "4:5" | "1:1";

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

export interface CarouselMeta {
  titulo: string;
  handle: string;
  marca: string;
  data: string;
  template: string;
  formato: FormatId;
  destaque: string;
  destaqueClaro?: string;
  /** Brand palette of the "marca" template (EP-26.02), built from the business profile. */
  paleta?: BrandPalette;
  /** Briefing of this carousel (EP-26.03): funnel stage, awareness, angle, structure, CTA and goal. */
  briefing?: Briefing;
  /** Up to five hook variations of the cover (EP-26.06). */
  capas?: CoverVariant[];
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
