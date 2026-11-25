// Hook variations of the cover (EP-26.06): up to five alternative covers stored in meta.capas, from the chat
// (`<carrossel mode="capas">`) or from the angle hook templates. Using one swaps it with the current cover, which goes
// back to the list, so every hook tried stays available for testing (26.08). Pure: no DOM, no fetch.
import { ANGLES, findAngle } from "./library/funnel.ts";
import { roteiroToHtml, sanitizeHtml } from "./sanitize.ts";
import type { CarouselData, CoverVariant } from "./types.ts";

export const MAX_COVERS = 5;
const ORIGINS: CoverVariant["origem"][] = ["chat", "molde", "anterior"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const today = (): string => new Date().toISOString().slice(0, 10);
const newId = (): string => `c${Math.random().toString(36).slice(2, 9)}`;

/** Stored variants (HTML already): sanitized, known fields only, at most five. */
export function normalizeCovers(raw: unknown): CoverVariant[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_COVERS).flatMap((item) => {
    const r = obj(item);
    const titulo = sanitizeHtml(str(r.titulo, 400));
    if (!titulo.trim()) return [];
    const v: CoverVariant = {
      id: /^[\w-]{1,24}$/.test(str(r.id, 24)) ? str(r.id, 24) : newId(),
      titulo,
      texto: sanitizeHtml(str(r.texto, 800)),
      origem: ORIGINS.includes(r.origem as CoverVariant["origem"]) ? (r.origem as CoverVariant["origem"]) : "chat",
      criada: DATE.test(str(r.criada, 10)) ? str(r.criada, 10) : today(),
    };
    if (findAngle(r.angulo)) v.angulo = r.angulo as string;
    if (DATE.test(str(r.usadaEm, 10))) v.usadaEm = str(r.usadaEm, 10);
    return [v];
  });
}

/** New variants from roteiro text (markdown-ish, as the chat writes it) go first; the oldest fall off past five. */
export function addCovers(
  data: CarouselData,
  incoming: Array<{ angulo?: unknown; titulo?: unknown; texto?: unknown }>,
  origem: CoverVariant["origem"],
): CarouselData {
  const fresh = incoming.flatMap((c) => {
    const titulo = roteiroToHtml(str(c.titulo, 400));
    if (!titulo.trim()) return [];
    const v: CoverVariant = { id: newId(), titulo, texto: roteiroToHtml(str(c.texto, 800)), origem, criada: today() };
    if (findAngle(c.angulo)) v.angulo = c.angulo as string;
    return [v];
  });
  if (!fresh.length) return data;
  const capas = [...fresh, ...(data.meta.capas ?? [])].slice(0, MAX_COVERS);
  return { ...data, meta: { ...data.meta, capas } };
}

/** Puts the variant on the first slide; the cover it replaces goes back to the list as "anterior". */
export function useCover(data: CarouselData, id: string): CarouselData {
  const list = data.meta.capas ?? [];
  const chosen = list.find((c) => c.id === id);
  const cover = data.slides[0];
  if (!chosen || !cover) return data;
  const previous: CoverVariant = {
    id: newId(),
    titulo: cover.titulo,
    texto: cover.texto,
    origem: "anterior",
    criada: today(),
    usadaEm: today(),
  };
  const rest = list.filter((c) => c.id !== id);
  const capas = (cover.titulo.trim() ? [previous, ...rest] : rest).slice(0, MAX_COVERS);
  const slides = [{ ...cover, titulo: chosen.titulo, texto: chosen.texto }, ...data.slides.slice(1)];
  return { ...data, slides, meta: { ...data.meta, capas } };
}

export function removeCover(data: CarouselData, id: string): CarouselData {
  const capas = (data.meta.capas ?? []).filter((c) => c.id !== id);
  return { ...data, meta: { ...data.meta, capas } };
}

/** One variant per chosen angle from its first hook template (brackets to fill; the review flags them). */
export function coversFromAngles(data: CarouselData, angleIds: string[]): CarouselData {
  const angles = angleIds.map(findAngle).filter((a) => a !== undefined);
  return addCovers(
    data,
    angles.map((a) => ({ angulo: a.id, titulo: a.hooks[0], texto: a.promise })),
    "molde",
  );
}

/** Chat request for variations, one per angle, in the capas block; the slides are not touched. */
export function coversPrompt(angleIds: string[]): string {
  const chosen = angleIds.map(findAngle).filter((a) => a !== undefined);
  const angles = (chosen.length ? chosen : ANGLES.slice(0, 4)).map((a) => `- ${a.id}: ${a.name} (${a.promise})`);
  return [
    `Escreva ${angles.length} variações de gancho para a capa deste carrossel, uma por ângulo:`,
    angles.join("\n"),
    "Cada título com até 70 caracteres e 1 a 3 palavras de destaque entre *asteriscos*; subtítulo curto. Siga o perfil e o briefing; nada de número ou promessa que o perfil não sustente.",
    'Responda só com <carrossel mode="capas">{"capas":[{"angulo":"tempo","titulo":"...","texto":"..."}]}</carrossel>, sem mexer nos slides.',
  ].join("\n\n");
}
