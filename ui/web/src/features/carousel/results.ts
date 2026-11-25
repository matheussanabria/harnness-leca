// Results per carousel (EP-26.08): what each publication did, typed by hand from the Instagram insights, and the
// comparison by angle and by structure across the project's carousels. Rates are weighted (sum over sum), and small
// samples are flagged, as the sales guide asks (no goals before enough data). Pure: no DOM, no fetch.
import { findAngle } from "./library/funnel.ts";
import { findStructure } from "./library/structures.ts";
import { htmlToText } from "./sanitize.ts";
import type { CarouselData, Publication } from "./types.ts";

export const MAX_PUBLICATIONS = 20;
export const SMALL_SAMPLE = 3;
const COUNTS = ["alcance", "salvamentos", "compartilhamentos", "comentarios", "conversas"] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const count = (v: unknown): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 1e9) : 0;
};
const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

function normalizeOne(raw: unknown): Publication | null {
  const r = obj(raw);
  const data = text(r.data, 10);
  if (!DATE.test(data)) return null;
  const p: Publication = {
    id: /^[\w-]{1,24}$/.test(text(r.id, 24)) ? text(r.id, 24) : `p${Math.random().toString(36).slice(2, 9)}`,
    data,
    capa: text(r.capa, 140),
    alcance: count(r.alcance),
    salvamentos: count(r.salvamentos),
    compartilhamentos: count(r.compartilhamentos),
    comentarios: count(r.comentarios),
    conversas: count(r.conversas),
    notas: text(r.notas, 400),
  };
  if (findAngle(r.angulo)) p.angulo = r.angulo as string;
  if (findStructure(r.estrutura)) p.estrutura = r.estrutura as string;
  const horas = Number(r.horas);
  if (Number.isFinite(horas) && horas > 0) p.horas = Math.min(Math.round(horas * 10) / 10, 1000);
  return p;
}

/** Stored publications: valid dates only, counts as non-negative integers, newest first, at most twenty. */
export function normalizePublications(raw: unknown): Publication[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeOne)
    .filter((p): p is Publication => p !== null)
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, MAX_PUBLICATIONS);
}

/** A new entry pre-filled with today, the current cover and the briefing's angle and structure. */
export function draftPublication(data: CarouselData, today = new Date().toISOString().slice(0, 10)): Publication {
  const b = data.meta.briefing;
  const p: Publication = {
    id: `p${Math.random().toString(36).slice(2, 9)}`,
    data: today,
    capa: htmlToText(data.slides[0]?.titulo ?? "").slice(0, 140),
    alcance: 0,
    salvamentos: 0,
    compartilhamentos: 0,
    comentarios: 0,
    conversas: 0,
    notas: "",
  };
  if (b?.angulo) p.angulo = b.angulo;
  if (b?.estrutura) p.estrutura = b.estrutura;
  return p;
}

export function addPublication(data: CarouselData, entry: unknown): CarouselData {
  const p = normalizeOne(entry);
  if (!p) return data;
  const publicacoes = normalizePublications([p, ...(data.meta.publicacoes ?? []).filter((x) => x.id !== p.id)]);
  return { ...data, meta: { ...data.meta, publicacoes } };
}

export function removePublication(data: CarouselData, id: string): CarouselData {
  return { ...data, meta: { ...data.meta, publicacoes: (data.meta.publicacoes ?? []).filter((p) => p.id !== id) } };
}

export interface Rates {
  posts: number;
  alcance: number;
  salvamento: number | null;
  compartilhamento: number | null;
  conversa: number | null;
  horasPorConversa: number | null;
  amostraPequena: boolean;
}

/** Weighted rates of a set of publications (null when there is no reach or no conversation to divide by). */
export function ratesOf(list: Publication[]): Rates {
  const sum = Object.fromEntries(COUNTS.map((k) => [k, list.reduce((n, p) => n + p[k], 0)])) as Record<
    (typeof COUNTS)[number],
    number
  >;
  const hours = list.reduce((n, p) => n + (p.horas ?? 0), 0);
  const per = (n: number) => (sum.alcance > 0 ? n / sum.alcance : null);
  return {
    posts: list.length,
    alcance: sum.alcance,
    salvamento: per(sum.salvamentos),
    compartilhamento: per(sum.compartilhamentos),
    conversa: per(sum.conversas),
    horasPorConversa: hours > 0 && sum.conversas > 0 ? hours / sum.conversas : null,
    amostraPequena: list.length < SMALL_SAMPLE,
  };
}

export interface ComparisonRow extends Rates {
  key: string;
  name: string;
}

/** Rows by angle or by structure over every publication of the given carousels, best conversation rate first. */
export function compareBy(carousels: CarouselData[], by: "angulo" | "estrutura"): ComparisonRow[] {
  const groups = new Map<string, Publication[]>();
  for (const p of carousels.flatMap((c) => c.meta.publicacoes ?? [])) {
    const key = p[by] ?? "";
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const nameOf = (key: string) =>
    !key ? "Sem registro" : by === "angulo" ? (findAngle(key)?.name ?? key) : (findStructure(key)?.name ?? key);
  return [...groups.entries()]
    .map(([key, list]) => ({ key, name: nameOf(key), ...ratesOf(list) }))
    .sort((a, b) => (b.conversa ?? -1) - (a.conversa ?? -1) || (b.salvamento ?? -1) - (a.salvamento ?? -1));
}

/** "2,4%" style percentage, or a dash. */
export const percent = (rate: number | null): string =>
  rate === null ? "-" : `${(rate * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
