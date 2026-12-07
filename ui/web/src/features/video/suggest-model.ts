// Pure rules of the clip suggestions (EP-28.03): engine choice, estimate, consent, score label, reactions.
import { stamp } from "./clips-model.ts";

export interface ReactionMarker {
  atMs: number;
  strength: "forte" | "media";
  kind: "volume" | "grito";
}

export interface EngineModel {
  id: string;
  label: string;
  note: string;
}

export interface EngineInfo {
  id: string;
  label: string;
  where: "local" | "remote";
  available: boolean;
  reason?: string;
  models: EngineModel[];
  readsImages: boolean;
  soon?: boolean;
}

export interface Choice {
  engineId: string;
  modelId: string;
}

/** A game that has a profile (EP-35.06). */
export interface GameInfo {
  id: string;
  name: string;
}

export interface SuggestRequest {
  engine: string;
  model: string;
  count: 5 | 10;
  target: string;
  /** Game profile id; absent keeps the generic request. */
  game?: string;
  consent: boolean;
}

export interface Issue {
  title: string;
  text: string;
  /** "other-model": offer to open the dialog again with another engine or model. */
  action: "other-model" | null;
}

/** Local engines first, then the ones that send the text out. */
export function groupEngines(engines: readonly EngineInfo[]): { local: EngineInfo[]; remote: EngineInfo[] } {
  return {
    local: engines.filter((e) => e.where === "local"),
    remote: engines.filter((e) => e.where === "remote"),
  };
}

/** Coming soon and unavailable engines (and engines with no model) cannot be chosen. */
export const isChoosable = (e: EngineInfo): boolean => !e.soon && e.available && e.models.length > 0;

export function choiceKey(c: Choice): string {
  return `${c.engineId}::${c.modelId}`;
}

export function parseChoice(key: string): Choice | null {
  const at = key.indexOf("::");
  return at < 0 ? null : { engineId: key.slice(0, at), modelId: key.slice(at + 2) };
}

/**
 * Default per the EP-28.10 spike (approved 2026-11-30): Claude Haiku with text only when it can run; otherwise the
 * first choosable model, local engines first. Null when nothing can run.
 */
export function defaultChoice(engines: readonly EngineInfo[]): Choice | null {
  const claude = engines.find((e) => e.id === "claude" && isChoosable(e));
  const haiku = claude?.models.find((m) => m.id === "haiku");
  if (claude && haiku) return { engineId: claude.id, modelId: haiku.id };
  const { local, remote } = groupEngines(engines);
  const engine = [...local, ...remote].find(isChoosable);
  const model = engine?.models[0];
  return engine && model ? { engineId: engine.id, modelId: model.id } : null;
}

export function resolveChoice(
  engines: readonly EngineInfo[],
  choice: Choice | null,
): { engine: EngineInfo; model: EngineModel } | null {
  const engine = engines.find((e) => e.id === choice?.engineId);
  const model = engine?.models.find((m) => m.id === choice?.modelId);
  return engine && model && isChoosable(engine) ? { engine, model } : null;
}

/** Name shown for a choice, e.g. "Claude · Haiku". */
export const choiceLabel = (engine: EngineInfo, model: EngineModel): string => `${engine.label} · ${model.label}`;

const HOUR_MS = 3_600_000;
// Measured in the EP-28.10 spike, per hour of recording: Haiku about 1 min, the local Ollama model about 6 min.
function minutesPerHour(engine: EngineInfo, model: EngineModel): number | null {
  if (engine.id === "claude" && /haiku/i.test(model.id)) return 1;
  if (engine.id === "ollama") return 6;
  return null;
}

/** Time and cost of a run; only what the spike measured, the rest is said as not measured. */
export function estimate(engine: EngineInfo, model: EngineModel, durationMs: number): { time: string; cost: string } {
  const perHour = minutesPerHour(engine, model);
  const minutes =
    perHour === null || durationMs <= 0 ? null : Math.max(1, Math.round((durationMs / HOUR_MS) * perHour));
  const cost = engine.where === "local" ? "sem custo" : /haiku/i.test(model.id) ? "centavos" : "não medido";
  return { time: minutes === null ? "não medido" : `cerca de ${minutes} min`, cost };
}

export function consentText(engine: EngineInfo): string {
  return `O texto desta live, com os tempos, será enviado para ${engine.label}. O áudio e o arquivo de vídeo nunca saem deste computador.`;
}

/** Remote engines need the consent box; local ones do not. */
export function canRun(engine: EngineInfo | null, consent: boolean): boolean {
  return !!engine && isChoosable(engine) && (engine.where === "local" || consent);
}

export function scoreLabel(score: number): { text: string; tone: "hi" | "mid" | "lo" } {
  if (score >= 8) return { text: "Forte", tone: "hi" };
  if (score >= 6) return { text: "Bom", tone: "hi" };
  if (score >= 4) return { text: "Médio", tone: "mid" };
  return { text: "Fraco", tone: "lo" };
}

export function reactionText(m: ReactionMarker): string {
  const how = m.kind === "grito" ? "grito ou risada" : "pico de volume";
  return `reação ${m.strength === "forte" ? "forte" : "média"} (${how}) em ${stamp(m.atMs).slice(0, -2)}`;
}

/** The nearest reaction before or after `timeMs` (more than 1 s away). Null when there is none that way. */
export function nearestReaction(
  markers: readonly ReactionMarker[],
  timeMs: number,
  dir: 1 | -1,
): ReactionMarker | null {
  let found: ReactionMarker | null = null;
  for (const m of markers) {
    if (dir > 0 && m.atMs > timeMs + 1000 && (!found || m.atMs < found.atMs)) found = m;
    if (dir < 0 && m.atMs < timeMs - 1000 && (!found || m.atMs > found.atMs)) found = m;
  }
  return found;
}

const rank = (m: ReactionMarker) => (m.strength === "forte" ? 2 : 1) + (m.kind === "grito" ? 1 : 0);

/** Markers inside [startMs, endMs], keeping the strongest of each of `slots` slices so a 9 h live stays drawable. */
export function visibleMarkers(
  markers: readonly ReactionMarker[],
  startMs: number,
  endMs: number,
  slots: number,
): ReactionMarker[] {
  const span = Math.max(1, endMs - startMs);
  const best = new Map<number, ReactionMarker>();
  for (const m of markers) {
    if (m.atMs < startMs || m.atMs > endMs) continue;
    const slot = Math.min(slots - 1, Math.floor(((m.atMs - startMs) / span) * slots));
    const cur = best.get(slot);
    if (!cur || rank(m) > rank(cur)) best.set(slot, m);
  }
  return [...best.values()].sort((a, b) => a.atMs - b.atMs);
}

/** `{ kept, leftOut }` of a finished job, when the job view exposes it. */
export function resultCounts(result: unknown): { kept: number; leftOut: number | null } | null {
  const r = result as { kept?: unknown; leftOut?: unknown } | null | undefined;
  return typeof r?.kept === "number"
    ? { kept: r.kept, leftOut: typeof r.leftOut === "number" ? r.leftOut : null }
    : null;
}

export const countLabel = (n: number): string => `${n} ${n === 1 ? "sugestão" : "sugestões"}`;

/** Sentence for the live region after the list was reloaded. */
export function doneText(pending: number, counts: { leftOut: number | null } | null): string {
  const out = counts?.leftOut ? ` ${counts.leftOut} ficaram de fora por nota baixa.` : "";
  return `${countLabel(pending)} na lista. Revise cada uma.${out}`;
}

/** The server's refusal or the job's failure as a title and a sentence. */
export function issueFor(code: string, message: string, engineLabel: string, reason?: string): Issue {
  if (code === "engine_unavailable")
    return {
      title: `${engineLabel} não está conectado neste computador`,
      text: `Nada foi enviado. ${reason ? `${reason} ` : ""}Conecte a conta no terminal ou escolha outro motor.`,
      action: "other-model",
    };
  if (code === "engine_timeout")
    return {
      title: `${engineLabel} não respondeu a tempo`,
      text: "Passou de 5 min. Nada foi adicionado e as sugestões aceitas continuam na lista.",
      action: "other-model",
    };
  if (code === "no_transcription")
    return {
      title: "Esta live ainda não tem transcrição",
      text: "As sugestões usam o texto com os tempos. Transcreva a live na etapa 2 e volte aqui. As reações no gráfico já funcionam sem isso.",
      action: null,
    };
  if (code === "consent_required")
    return {
      title: "É preciso autorizar o envio",
      text: "Nada foi enviado. Marque a autorização no painel e tente de novo.",
      action: "other-model",
    };
  if (code === "video_busy")
    return {
      title: "Há outro trabalho rodando neste vídeo",
      text: "Espere ele terminar e peça as sugestões de novo.",
      action: null,
    };
  return {
    title: "A análise não terminou",
    text: `${message || "Não foi possível pedir as sugestões."} Nada foi adicionado.`,
    action: "other-model",
  };
}
