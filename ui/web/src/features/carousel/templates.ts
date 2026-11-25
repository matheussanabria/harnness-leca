// The six slide templates of the Carrossel MVP. A new template = one entry here plus a `.tpl-<id>` block in slides.css.
import type { FormatId } from "./types.ts";

export interface Template {
  id: string;
  nome: string;
  destaque: string;
  /** Background of the cover; with `alternar` the other slides alternate from it. */
  capa: "claro" | "escuro";
  /** Light-slide background (from slides-templates.css), used to keep the highlight readable on it. */
  claroBg: string;
  /** Dark-slide background, same purpose; for gradients, the lightest area that text can fall on. */
  escuroBg: string;
}

export const TEMPLATES: readonly Template[] = Object.freeze([
  { id: "brand", nome: "Brand", destaque: "#ff5a1f", capa: "claro", claroBg: "#ebebeb", escuroBg: "#3e4152" },
  { id: "impacto", nome: "Impacto", destaque: "#ff8a1f", capa: "escuro", claroBg: "#f7f5f2", escuroBg: "#0e0d0d" },
  { id: "minimal", nome: "Minimal", destaque: "#b08d57", capa: "claro", claroBg: "#faf8f3", escuroBg: "#1c1c1c" },
  { id: "neon", nome: "Neon", destaque: "#39ff88", capa: "escuro", claroBg: "#e9fff2", escuroBg: "#0b0f14" },
  {
    id: "ia",
    nome: "IA (laranja, roxo e preto)",
    destaque: "#ff7a1a",
    capa: "escuro",
    claroBg: "#f6f3fc",
    escuroBg: "#0c0a12",
  },
  // Aurora paints soft gradients: the pink corner is its darkest light area, the violet glow its lightest dark one.
  { id: "aurora", nome: "Aurora", destaque: "#ffd166", capa: "escuro", claroBg: "#ffd6f1", escuroBg: "#6c3bff" },
  // EP-26.02: colours and fonts come from meta.paleta (business profile); .tpl-marca holds the fallbacks.
  {
    id: "marca",
    nome: "Marca do perfil",
    destaque: "#ff5a1f",
    capa: "escuro",
    claroBg: "#ebebeb",
    escuroBg: "#3e4152",
  },
]);

/** Drawing size of each format in CSS px (EP-26.11 adds 9:16 and 16:9; 16:9 is drawn 1920 wide). */
export const FORMATS: Readonly<Record<FormatId, { w: number; h: number }>> = Object.freeze({
  "3:4": { w: 1080, h: 1440 },
  "4:5": { w: 1080, h: 1350 },
  "1:1": { w: 1080, h: 1080 },
  "9:16": { w: 1080, h: 1920 },
  "16:9": { w: 1920, h: 1080 },
});

export const SLIDE_WIDTH = 1080;

export interface Destination {
  id: string;
  nome: string;
  formato: FormatId;
  /** Exported width at the standard quality; the maximum quality doubles it. */
  exportW: number;
}

/** Named destinations shown in the format menu; several can share a format (reels and tiktok). */
export const DESTINATIONS: readonly Destination[] = Object.freeze([
  { id: "post", nome: "Post Instagram", formato: "4:5", exportW: 1080 },
  { id: "retrato", nome: "Post retrato (grade 3:4)", formato: "3:4", exportW: 1080 },
  { id: "quadrado", nome: "Post quadrado", formato: "1:1", exportW: 1080 },
  { id: "reels", nome: "Reels e Stories", formato: "9:16", exportW: 1080 },
  { id: "tiktok", nome: "TikTok", formato: "9:16", exportW: 1080 },
  { id: "thumbnail", nome: "Thumbnail (YouTube)", formato: "16:9", exportW: 1280 },
  { id: "video", nome: "Vídeo", formato: "16:9", exportW: 1920 },
]);

/** The stored destination when it matches the format, else the first destination of that format. */
export function destinationOf(meta: { formato: FormatId; destino?: string }): Destination {
  const named = DESTINATIONS.find((d) => d.id === meta.destino && d.formato === meta.formato);
  return named ?? (DESTINATIONS.find((d) => d.formato === meta.formato) as Destination);
}

/** Exported pixel size for a quality (1 standard, 2 maximum). */
export function exportSize(meta: { formato: FormatId; destino?: string }, quality: number): { w: number; h: number } {
  const f = FORMATS[meta.formato];
  const w = Math.round(destinationOf(meta).exportW * quality);
  return { w, h: Math.round((w * f.h) / f.w) };
}

export function findTemplate(id: string | undefined): Template {
  return TEMPLATES.find((t) => t.id === id) ?? (TEMPLATES[0] as Template);
}

export function isFormat(value: unknown): value is FormatId {
  return typeof value === "string" && Object.hasOwn(FORMATS, value);
}
