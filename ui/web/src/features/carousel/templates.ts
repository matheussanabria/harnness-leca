// The six slide templates of the Carrossel MVP. A new template = one entry here plus a `.tpl-<id>` block in slides.css.
import type { FormatId } from "./types.ts";

export interface Template {
  id: string;
  nome: string;
  destaque: string;
  /** Background of the cover; with `alternar` the other slides alternate from it. */
  capa: "claro" | "escuro";
}

export const TEMPLATES: readonly Template[] = Object.freeze([
  { id: "brand", nome: "Brand", destaque: "#ff5a1f", capa: "claro" },
  { id: "impacto", nome: "Impacto", destaque: "#ff8a1f", capa: "escuro" },
  { id: "minimal", nome: "Minimal", destaque: "#b08d57", capa: "claro" },
  { id: "neon", nome: "Neon", destaque: "#39ff88", capa: "escuro" },
  { id: "ia", nome: "IA (laranja, roxo e preto)", destaque: "#ff7a1a", capa: "escuro" },
  { id: "aurora", nome: "Aurora", destaque: "#ffd166", capa: "escuro" },
  // EP-26.02: colours and fonts come from meta.paleta (business profile); .tpl-marca holds the fallbacks.
  { id: "marca", nome: "Marca do perfil", destaque: "#ff5a1f", capa: "escuro" },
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
