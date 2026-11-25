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

/** Slide height in px for a 1080 px width. */
export const FORMATS: Readonly<Record<FormatId, number>> = Object.freeze({ "3:4": 1440, "4:5": 1350, "1:1": 1080 });

export const SLIDE_WIDTH = 1080;

export function findTemplate(id: string | undefined): Template {
  return TEMPLATES.find((t) => t.id === id) ?? (TEMPLATES[0] as Template);
}

export function isFormat(value: unknown): value is FormatId {
  return typeof value === "string" && Object.hasOwn(FORMATS, value);
}
