// Pure rules of the video panel (EP-27.11): steps, job labels and formatting.
export type Step = "upload" | "transcribe" | "edit" | "review" | "done";

export const STEP_LABELS = ["Enviar", "Transcrever", "Cortes e legenda", "Renderizar", "Conferir e aprovar"] as const;

/** Index of the highlighted stage; a running render shows stage 4 whatever the files say. */
export function stageIndex(step: Step, rendering: boolean): number {
  if (rendering) return 3;
  return { upload: 0, transcribe: 1, edit: 2, review: 4, done: 4 }[step];
}

export interface CheckItem {
  id: string;
  status: "ok" | "warn" | "fail";
  message: string;
}

export const ITEM_NAMES: Record<string, string> = {
  duracao: "Duração",
  proporcao: "Proporção",
  volume: "Volume",
  quadros_congelados: "Imagem parada",
  legenda: "Legenda",
  conferencia: "Conferência",
};

export const VERDICTS: Record<string, string> = {
  passed: "Aprovado na conferência automática",
  attention: "Revisar: há pontos de atenção",
  failed: "Reprovado na conferência: ajuste antes de aprovar",
  error: "A conferência não rodou: não é possível aprovar",
};

/** A video can be approved only after the person confirms watching it and the check did not fail. */
export function canApprove(status: string | undefined, watched: boolean, approved: boolean): boolean {
  return watched && !approved && (status === "passed" || status === "attention");
}

/** "1:05" for 65000. */
export function clock(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Same rule as the server: names the id of a new video. Empty when it is not valid. */
export function cleanVideoId(text: string): string {
  const id = text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return /^[a-z0-9]/.test(id) ? id : "";
}

export function jobLabel(job: { status: string; step?: string; percent: number }): string {
  if (job.status === "interrupted") return "Interrompido";
  if (job.status === "queued") return "Na fila";
  const names: Record<string, string> = {
    transcribe: "Transcrevendo",
    probe: "Lendo o arquivo",
    captions: "Preparando a legenda",
    compose: "Montando o vídeo",
    check: "Conferindo",
  };
  return `${names[job.step ?? ""] ?? "Trabalhando"}, ${job.percent}%`;
}

export interface CutPoint {
  /** 1-based position in the list. */
  n: number;
  /** Removed stretch on the recording, in ms. */
  from: number;
  to: number;
  /** Where the join falls in the finished video, in ms. */
  joinAt: number;
}

/** The stretches the cuts removed, with the place of each join in the finished video. `keep` is ordered, in ms. */
export function cutPoints(keep: { from: number; to: number }[], sourceMs: number): CutPoint[] {
  const points: CutPoint[] = [];
  let kept = 0;
  let cursor = 0;
  for (const segment of keep) {
    if (segment.from > cursor) points.push({ n: points.length + 1, from: cursor, to: segment.from, joinAt: kept });
    kept += segment.to - segment.from;
    cursor = segment.to;
  }
  if (sourceMs > cursor) points.push({ n: points.length + 1, from: cursor, to: sourceMs, joinAt: kept });
  return points;
}

/** Window played around a join: some seconds before and after, never outside the video. */
export function joinWindow(joinAt: number, totalMs: number, aroundMs = 2500): { start: number; end: number } {
  return { start: Math.max(0, joinAt - aroundMs) / 1000, end: Math.min(totalMs, joinAt + aroundMs) / 1000 };
}

/** Destinations the render accepts (same ids as the server). Horizontal ones have no captions yet. */
export const TARGETS = [
  { id: "reels", label: "Instagram Reels", horizontal: false },
  { id: "tiktok", label: "TikTok", horizontal: false },
  { id: "shorts", label: "YouTube Shorts", horizontal: false },
  { id: "youtube", label: "YouTube (horizontal)", horizontal: true },
] as const;

/** The render request for the chosen destination: horizontal videos go without captions. */
export function renderPayload(
  source: string,
  style: string,
  autoCuts: boolean,
  target: string,
): Record<string, unknown> {
  const horizontal = TARGETS.find((t) => t.id === target)?.horizontal ?? false;
  return horizontal ? { source, autoCuts, target, captions: false } : { source, style, autoCuts, target };
}

const WINDOW_MS = 10 * 60 * 1000;
const KIND_NAMES: Record<string, string> = { transcribe: "transcrição", render: "render", cuts: "trabalho" };

export interface InterruptedSummary {
  /** Windows of 10 min already transcribed and total; null when the kind has none or the data is missing. */
  windows: { kept: number; total: number } | null;
  /** Percent of windows kept, for the bar. */
  percent: number;
  /** Text of the notice. */
  message: string;
}

/** What the "Interrompido" notice says for a job, with the kept transcription windows (blocks of 10 min). */
export function interruptedSummary(
  job: { kind?: string },
  resume: { doneMs: number; totalMs: number } | null,
): InterruptedSummary {
  const name = KIND_NAMES[job.kind ?? ""] ?? "trabalho";
  const head = `O servidor reiniciou durante ${job.kind === "render" ? "o" : "a"} ${name}.`;
  if (job.kind === "render") {
    return {
      windows: null,
      percent: 0,
      message: `${head} O render recomeça do início: nenhum arquivo parcial foi mantido. Seus cortes e a legenda continuam salvos.`,
    };
  }
  if (job.kind === "transcribe" && resume && resume.totalMs > 0) {
    const total = Math.ceil(resume.totalMs / WINDOW_MS);
    const kept = Math.min(total, Math.floor(resume.doneMs / WINDOW_MS));
    return {
      windows: { kept, total },
      percent: Math.round((kept / total) * 100),
      message: `${head} ${kept} de ${total} janelas de 10 min já estavam prontas e serão mantidas.`,
    };
  }
  if (job.kind === "transcribe") return { windows: null, percent: 0, message: `${head} Tente de novo para continuar.` };
  return { windows: null, percent: 0, message: `${head} Tente de novo ou descarte.` };
}
