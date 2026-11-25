// Automatic carousel review (EP-26.05): the checks of the carousel-copy skill that code can do, so the model is not
// asked for them. Text only (lengths, one idea, CTA, numbers, urgency, emoji, size, briefing fit); contrast is measured
// on the painted slides by reviewContrast.ts. Pure: no DOM, no fetch.
import { type Briefing, briefingPrompt } from "./briefing.ts";
import { languageFindings } from "./language.ts";
import { findStructure, skeletonLength } from "./library/structures.ts";
import { htmlToText } from "./sanitize.ts";
import type { CarouselData, Slide } from "./types.ts";

export type Severity = "erro" | "aviso";

export interface Finding {
  /** Slide index, or -1 for the carousel as a whole. */
  slide: number;
  code: string;
  severity: Severity;
  message: string;
}

export const LIMITS = Object.freeze({ hook: 70, title: 70, body: 220 });
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const URGENCY =
  /\b(s[oó] hoje|[uú]ltimas? (vagas?|unidades?|chances?)|acaba hoje|por tempo limitado|corre que|imperd[ií]vel|agora ou nunca|[uú]ltima chance|vagas limitadas)\b/i;
const NUMBER = /(\d+(?:[.,]\d+)?\s?%|R\$\s?\d[\d.,]*|\b\d+(?:[.,]\d+)?\s?(?:x|vezes)\s+mais\b)/gi;
const PLACEHOLDER = /\[[^\]]{1,60}\]/;
const BUY = /\b(compr[ae]|comprar|pre[cç]o|or[cç]amento|contrat[ae]|assin[ae]|pague)\b/i;
const TOP_OF_FUNNEL = new Set(["atrair", "capturar"]);

const text = (html: string): string => htmlToText(html).replace(/\s+/g, " ").trim();

function slideTexts(s: Slide): string[] {
  const extras = (s.elementos ?? []).map((e) => e.conteudo.texto ?? ""); // CTA, text and @ elements (EP-26.14)
  return [s.titulo, s.texto, s.tag, ...s.chips, ...s.blocos.flatMap((b) => [b.titulo, b.texto]), ...extras].map(text);
}

const numbersIn = (value: string): Set<string> =>
  new Set((value.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", ".")));

function slideFindings(s: Slide, i: number, profileNumbers: Set<string>): Finding[] {
  const out: Finding[] = [];
  const add = (code: string, severity: Severity, message: string) => out.push({ slide: i, code, severity, message });
  const title = text(s.titulo);
  const body = text(s.texto);
  const all = slideTexts(s).join(" ");
  const limit = s.tipo === "capa" ? LIMITS.hook : LIMITS.title;
  if (title.length > limit)
    add(
      "titulo-longo",
      "aviso",
      `${s.tipo === "capa" ? "Gancho" : "Título"} com ${title.length} caracteres (até ${limit}).`,
    );
  if (body.length > LIMITS.body)
    add("texto-longo", "aviso", `Texto com ${body.length} caracteres (até ${LIMITS.body}): divida em dois slides.`);
  if (/[.!?]\s+\S/.test(title)) add("duas-ideias", "aviso", "Título com duas frases: um slide, uma ideia.");
  if (EMOJI.test(all)) add("emoji", "erro", "Tem emoji; use um ícone Font Awesome.");
  if (URGENCY.test(all)) add("urgencia", "aviso", "Urgência ou escassez: só se for real e com o motivo no slide.");
  if (PLACEHOLDER.test(all)) add("a-confirmar", "aviso", "Ainda há texto entre colchetes para confirmar.");
  for (const n of new Set(all.match(NUMBER) ?? [])) {
    const value = [...numbersIn(n)][0] ?? "";
    if (!profileNumbers.has(value))
      add(
        "numero-sem-fonte",
        "aviso",
        `"${n.trim()}" não está no perfil do negócio: confirme a fonte ou marque [a confirmar].`,
      );
  }
  if (s.tamanho.texto < 0.85 || s.tamanho.titulo < 0.75)
    add("fonte-pequena", "aviso", "Fonte reduzida: no celular o texto fica pequeno demais.");
  return out;
}

function carouselFindings(data: CarouselData): Finding[] {
  const out: Finding[] = [];
  const add = (slide: number, code: string, message: string) => out.push({ slide, code, severity: "aviso", message });
  const n = data.slides.length;
  const ctas = data.slides.flatMap((s, i) => (s.tipo === "cta" ? [i] : []));
  if (data.slides[0]?.tipo !== "capa") add(0, "sem-capa", "O primeiro slide não é capa: o gancho fica sem destaque.");
  if (!ctas.length) add(-1, "sem-cta", "Nenhum slide de CTA: termine com um único pedido.");
  for (const i of ctas.slice(1)) add(i, "cta-duplo", "Mais de um CTA: deixe um pedido só, no último slide.");
  if (ctas.length && ctas.at(-1) !== n - 1)
    add(ctas.at(-1) as number, "cta-fora-do-fim", "O CTA não é o último slide.");
  const b: Briefing | undefined = data.meta.briefing;
  const last = ctas.at(-1);
  if (b?.etapa && TOP_OF_FUNNEL.has(b.etapa) && last !== undefined) {
    const s = data.slides[last] as Slide;
    if (BUY.test(`${text(s.titulo)} ${text(s.texto)}`))
      add(
        last,
        "cta-compra-no-topo",
        "Topo do funil: o CTA não deve pedir compra; peça para salvar, comentar ou seguir.",
      );
  }
  const structure = findStructure(b?.estrutura);
  if (structure) {
    const max = Math.min(
      10,
      structure.steps.reduce((m, st) => m + (st.repeat?.max ?? 1), 0),
    );
    if (n < skeletonLength(structure) || n > max)
      add(
        -1,
        "fora-da-estrutura",
        `A estrutura ${structure.name} pede de ${skeletonLength(structure)} a ${max} slides; há ${n}.`,
      );
  }
  if (EMOJI.test(data.meta.legenda))
    out.push({ slide: -1, code: "emoji", severity: "erro", message: "A legenda tem emoji." });
  return out;
}

/** Every text finding, carousel-level first, then by slide. `profile` is the business profile (or null). */
export function reviewCarousel(data: CarouselData, profile: unknown = null): Finding[] {
  const profileNumbers = numbersIn(profile ? JSON.stringify(profile) : "");
  return [
    ...carouselFindings(data),
    ...data.slides.flatMap((s, i) => slideFindings(s, i, profileNumbers)),
    ...languageFindings(data),
  ].sort((a, b) => a.slide - b.slide);
}

/** Counts per slide index, for the badges on the cards. */
export function countBySlide(findings: Finding[]): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const f of findings) if (f.slide >= 0) counts[f.slide] = (counts[f.slide] ?? 0) + 1;
  return counts;
}

export const REVIEW_PROMPT_MAX = 2000;

/** Chat request for a full review with the carousel-copy skill, carrying the automatic findings. */
export function reviewPrompt(data: CarouselData, findings: Finding[]): string {
  const lines = findings
    .slice(0, 15)
    .map((f) => `- ${f.slide < 0 ? "Carrossel" : `Slide ${f.slide + 1}`}: ${f.message}`);
  const brief = briefingPrompt(data.meta.briefing) ? "Siga o briefing que vai junto." : "";
  const parts = [
    "Revise este carrossel com a skill carousel-copy: confira cada número, prazo, preço, depoimento e promessa contra o perfil do negócio, um assunto por slide e um único CTA. Revise também a ortografia e o sentido (módulo de linguagem): coerência entre os slides, conotação, ambiguidade e palavras simples para quem não é da área.",
    brief,
    lines.length ? `Avisos do revisor automático:\n${lines.join("\n")}` : "O revisor automático não encontrou avisos.",
    'Corrija o que for preciso e devolva o carrossel inteiro no bloco <carrossel mode="slides">; marque com [a confirmar] o que o perfil não sustenta.',
  ];
  return parts.filter(Boolean).join("\n\n").slice(0, REVIEW_PROMPT_MAX);
}
