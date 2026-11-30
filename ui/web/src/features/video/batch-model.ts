// Pure rules of the batch of clips panel (EP-28.05): estimate, friendly errors, progress text and per-item actions.
// Shape of `trabalho/lote.json` (contract video-batch@1) as the server sends it, plus the computed `approved`.

export type ItemStatus = "queued" | "running" | "done" | "error" | "cancelled";

export interface BatchProblem {
  id?: string;
  status?: string;
  message?: string;
}

export interface BatchCheck {
  /** "passed" | "attention" | "failed" | "error" */
  status: string;
  report: string | null;
  sheet: string | null;
  problems: BatchProblem[];
}

export interface BatchItem {
  clipId: string;
  title: string;
  target: string;
  folder: string;
  status: ItemStatus;
  output: string | null;
  check: BatchCheck | null;
  error: string | null;
  code: string | null;
  durationMs: number | null;
  /** True only while the file on disk is exactly the approved one (computed by the server). */
  approved: boolean;
}

export interface Batch {
  schema: "video-batch@1";
  approvedRev: number;
  approvedAt: string;
  approvedBy: string;
  jobId: string | null;
  items: BatchItem[];
}

/** Render time is about this fraction of the summed clip duration (captions included). */
export const ESTIMATE_FACTOR = 0.35;

export type Tone = "" | "ok" | "warn";

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** "2 min 15 s" for 135000, "45 s" for 45000, "1 h 02 min" for 3720000. */
export function durationText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")} min`;
  if (m > 0) return s ? `${m} min ${String(s).padStart(2, "0")} s` : `${m} min`;
  return `${s} s`;
}

/** "cerca de 1 min de render para 2 min 15 s de vídeo". */
export function estimateText(totalMs: number): string {
  const renderSeconds = (totalMs * ESTIMATE_FACTOR) / 1000;
  const when = renderSeconds < 30 ? "menos de 1 min" : `cerca de ${Math.max(1, Math.round(renderSeconds / 60))} min`;
  return `${when} de render para ${durationText(totalMs)} de vídeo`;
}

const REFUSALS: Record<string, string> = {
  stale_clips: "A lista mudou desde que você a abriu. Feche este aviso, recarregue a página e aprove de novo.",
  no_clips: "Nenhum recorte aceito na lista. Aceite ao menos um para gerar.",
  video_busy: "Já há um trabalho em andamento neste vídeo. Espere terminar e tente de novo.",
  no_source: "A lista não tem vídeo de origem. Envie e transcreva a gravação antes.",
  file_not_found: "O vídeo de origem não foi encontrado na pasta bruto. Envie o arquivo de novo.",
  nothing_to_retry: "Não há recortes com erro ou cancelados para gerar de novo.",
};

/** Sentence for a refusal of the render or retry request; `technical` is the server text when the code is unknown. */
export function refusalText(code: string, technical: string): string {
  return REFUSALS[code] ?? (technical || "Não foi possível iniciar o lote.");
}

const FAILURES: Record<string, string> = {
  ffmpeg_failed: "Falha ao codificar o vídeo deste trecho.",
  ffmpeg_missing: "O ffmpeg não foi encontrado neste computador.",
  empty_output: "Os cortes deste recorte não deixam nenhum quadro.",
  no_transcription: "Falta a transcrição para gerar a legenda deste recorte.",
  transcription_mismatch: "A transcrição é de outro vídeo. Transcreva de novo.",
  no_speech_left: "Nenhuma palavra caiu dentro deste trecho, então não há legenda a gerar.",
  duration_too_long: "O vídeo deste recorte passa do limite de duração.",
  too_many_outputs: "A pasta de saída tem arquivos demais.",
  render_failed: "Não foi possível gerar este recorte.",
};

/** Friendly sentence for the error of a clip; the technical text stays in `item.error` and `item.code`. */
export function friendlyError(code: string | null): string {
  return (code && FAILURES[code]) || "Não foi possível gerar este recorte.";
}

const CHECK_WORDS: Record<string, { text: string; tone: "ok" | "warn" | "bad" }> = {
  passed: { text: "ok, sem pontos de atenção.", tone: "ok" },
  attention: { text: "atenção, há pontos para conferir.", tone: "warn" },
  failed: { text: "reprovado: este arquivo não pode ser aprovado.", tone: "bad" },
  error: { text: "não foi possível conferir este arquivo.", tone: "bad" },
};

export function checkSummary(check: BatchCheck | null): { text: string; tone: "ok" | "warn" | "bad" } {
  return check
    ? (CHECK_WORDS[check.status] ?? { text: check.status, tone: "warn" })
    : { text: "sem conferência.", tone: "warn" };
}

export interface ItemActions {
  /** Play the file of this clip. */
  watch: boolean;
  /** Show "Assisti" and "Aprovar". */
  approve: boolean;
  approved: boolean;
  retry: boolean;
  details: boolean;
}

/** What a clip allows now: approval needs a finished file whose check did not fail. */
export function itemActions(item: BatchItem): ItemActions {
  const done = item.status === "done" && !!item.output;
  const checked = item.check?.status === "passed" || item.check?.status === "attention";
  return {
    watch: done,
    approve: done && checked && !item.approved,
    approved: done && item.approved,
    retry: item.status === "error" || item.status === "cancelled",
    details: item.status === "error" && !!(item.error || item.code),
  };
}

export const isActive = (items: BatchItem[]) => items.some((i) => i.status === "queued" || i.status === "running");
export const retryable = (items: BatchItem[]) => items.filter((i) => i.status === "error" || i.status === "cancelled");

/** Whole-number percent of the overall progress, kept inside 0 to 100. */
export const clampPercent = (percent: number) => Math.max(0, Math.min(100, Math.round(percent || 0)));

/** "Progresso total 40% do vídeo a gerar (2 min 15 s)". */
export function overallText(percent: number, totalMs: number): string {
  return `${clampPercent(percent)}% do vídeo a gerar (${durationText(totalMs)})`;
}

/** The one sentence of the live region and the tone of its box. */
export function headline(items: BatchItem[]): { text: string; tone: Tone } {
  const n = items.length;
  const done = items.filter((i) => i.status === "done").length;
  const errors = items.filter((i) => i.status === "error").length;
  const cancelled = items.filter((i) => i.status === "cancelled").length;
  if (isActive(items)) {
    const at = items.findIndex((i) => i.status === "running");
    return { text: `Recorte ${Math.max(at, 0) + 1} de ${n} · renderizando`, tone: "" };
  }
  const ready = `${done} ${plural(done, "pronto", "prontos")}`;
  if (cancelled > 0)
    return {
      text: `Lote cancelado. ${ready}, ${cancelled} ${plural(cancelled, "cancelado", "cancelados")}${errors ? `, ${errors} com erro` : ""}.`,
      tone: "warn",
    };
  if (errors > 0) return { text: `Lote concluído: ${ready}, ${errors} com erro.`, tone: "warn" };
  return { text: `Lote concluído: ${ready}.`, tone: "ok" };
}
