// Carousel briefing (EP-26.03): funnel stage, awareness level, angle, structure, CTA and goal, stored in meta.briefing.
// It turns into a short prompt with only the chosen pieces of the library, and into an editable slide skeleton.
// Pure: no DOM, no fetch.
import {
  AWARENESS,
  type CtaId,
  ETHICS,
  findAngle,
  findAwareness,
  findCta,
  findStage,
  type StageId,
} from "./library/funnel.ts";
import { findStructure, STRUCTURES, type Structure, skeletonLength } from "./library/structures.ts";

export interface Briefing {
  etapa?: StageId;
  nivel?: number;
  angulo?: string;
  estrutura?: string;
  cta?: CtaId;
  /** What this carousel must achieve, in the user's words. */
  objetivo: string;
}

export const BRIEFING_PROMPT_MAX = 1800;
const OBJECTIVE_MAX = 200;

/** Keeps only known ids; undefined when nothing is left. */
export function normalizeBriefing(raw: unknown): Briefing | undefined {
  const r = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const b: Briefing = { objetivo: typeof r.objetivo === "string" ? r.objetivo.trim().slice(0, OBJECTIVE_MAX) : "" };
  if (findStage(r.etapa)) b.etapa = r.etapa as StageId;
  if (findAwareness(r.nivel)) b.nivel = r.nivel as number;
  if (findAngle(r.angulo)) b.angulo = r.angulo as string;
  if (findStructure(r.estrutura)) b.estrutura = r.estrutura as string;
  if (findCta(r.cta)) b.cta = r.cta as CtaId;
  return b.objetivo || b.etapa || b.nivel || b.angulo || b.estrutura || b.cta ? b : undefined;
}

/** Structures ordered by fit: stage and awareness matches first, library order as tie-break. */
export function rankStructures(b: Pick<Briefing, "etapa" | "nivel">): { structure: Structure; fits: boolean }[] {
  const score = (s: Structure) =>
    (b.etapa && s.stages.includes(b.etapa) ? 2 : 0) + (b.nivel && s.awareness.includes(b.nivel) ? 1 : 0);
  const best = b.etapa || b.nivel ? (b.etapa ? 2 : 0) + (b.nivel ? 1 : 0) : -1;
  return STRUCTURES.map((structure, i) => ({ structure, i, s: score(structure) }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map(({ structure, s }) => ({ structure, fits: s === best }));
}

function stepsText(s: Structure): string {
  return s.steps
    .map((st, i) => {
      const times = st.repeat ? ` (${st.repeat.min} a ${st.repeat.max} slides)` : "";
      const layout = st.layout ? `, layout ${st.layout}` : "";
      return `  ${i + 1}. ${st.role} (${st.tipo}${layout})${times}: ${st.guide}`;
    })
    .join("\n");
}

/** The briefing as prompt text, or "" when empty. Only the chosen library pieces go in. */
export function briefingPrompt(b: Briefing | undefined): string {
  if (!b) return "";
  const lines: string[] = [];
  if (b.objetivo) lines.push(`- Objetivo: ${b.objetivo}`);
  const stage = findStage(b.etapa);
  if (stage) lines.push(`- Etapa do funil: ${stage.name}; gatilhos que ajudam: ${stage.triggers}.`);
  const level = findAwareness(b.nivel);
  if (level) {
    const next = AWARENESS.find((a) => a.level === Math.min(5, level.level + 1)) ?? level;
    lines.push(`- Leitor no nível ${level.name}: fale um nível acima, nunca dois (${next.says}).`);
  }
  const angle = findAngle(b.angulo);
  if (angle) lines.push(`- Ângulo: ${angle.name} (${angle.promise}); ganchos de partida: ${angle.hooks.join(" | ")}`);
  const structure = findStructure(b.estrutura);
  if (structure) {
    const max = structure.steps.reduce((n, st) => n + (st.repeat?.max ?? 1), 0);
    lines.push(
      `- Estrutura: ${structure.name}, de ${skeletonLength(structure)} a ${Math.min(10, max)} slides, nesta ordem:`,
    );
    lines.push(stepsText(structure));
  }
  const cta = findCta(b.cta);
  if (cta) lines.push(`- CTA do último slide (um pedido só): ${cta.ask}.`);
  if (!lines.length) return "";
  lines.push(`- Limites: ${ETHICS}`);
  const head = "Briefing do carrossel (vale mais que as regras gerais de quantidade de slides e de CTA):";
  return `${head}\n${lines.join("\n")}`.slice(0, BRIEFING_PROMPT_MAX);
}

/** Editable skeleton of a structure as a roteiro (markdown-ish slides), one slide per step at its minimum. */
export function skeletonRoteiro(structureId: string): { slides: Record<string, unknown>[] } | null {
  const s = findStructure(structureId);
  if (!s) return null;
  const slides: Record<string, unknown>[] = [];
  for (const st of s.steps) {
    for (let k = 0; k < (st.repeat?.min ?? 1); k += 1) {
      const slide: Record<string, unknown> = { tipo: st.tipo, tag: st.role.toUpperCase(), titulo: st.guide, texto: "" };
      if (st.layout === "riscados") slide.blocos = [{ titulo: "Mito ou erro, como o público diz" }];
      if (st.layout === "colunas") slide.blocos = [{ titulo: "Antes" }, { titulo: "Depois" }];
      if (st.layout) slide.layout = st.layout;
      slides.push(slide);
    }
  }
  return { slides };
}
