// Pure rules of marking clips while the transcription runs (EP-28.11). `limitMs` is how far the text goes while it is
// unfinished; null means the transcription is complete and nothing is locked.
import { stamp, type Word } from "./clips-model.ts";
import { isLongSource } from "./model.ts";

/** Why generating, suggesting and "Cortes e legenda" wait for the end. */
export const LOCKED_SUGGEST = "Disponível quando a transcrição terminar.";
export const LOCKED_BATCH = "A lista é salva sozinha. Gerar os arquivos precisa da transcrição completa (legendas).";

export const shortTime = (ms: number): string => stamp(ms).slice(0, -2);

/** True when the point is past the text that is ready. */
export function afterLimit(ms: number, limitMs: number | null): boolean {
  return limitMs !== null && ms > limitMs;
}

/** Words a mark may snap to: past the limit there are none, so the mark keeps the player time. */
export function wordsForSnap(words: Word[], timeMs: number, limitMs: number | null): Word[] {
  return afterLimit(timeMs, limitMs) ? [] : words;
}

/** The point the transcript is drawn around: past the limit it stays on the last text. */
export function textTimeMs(timeMs: number, limitMs: number | null): number {
  return limitMs === null ? timeMs : Math.min(timeMs, limitMs);
}

/** The waiting card makes sense for a long recording (or one not probed yet) being transcribed. */
export function offersEarlyMarking(
  state: { sourceDurationMs?: number | null } | null | undefined,
  running: boolean,
  limitMs: number | null,
): boolean {
  if (limitMs !== null && limitMs > 0) return true;
  if (!running) return false;
  return state?.sourceDurationMs == null || isLongSource(state);
}

export function percentReady(limitMs: number | null, totalMs: number): number {
  if (limitMs === null) return 100;
  return totalMs > 0 ? Math.min(100, Math.round((limitMs / totalMs) * 100)) : 0;
}

export type PartialPhase = "running" | "interrupted" | "failed" | "stopped" | "done";

export function partialPhase(jobStatus: string | undefined, limitMs: number | null): PartialPhase {
  if (limitMs === null) return "done";
  if (jobStatus === "queued" || jobStatus === "running") return "running";
  if (jobStatus === "interrupted") return "interrupted";
  if (jobStatus === "error") return "failed";
  return "stopped";
}

export function partialStatus(
  phase: PartialPhase,
  limitMs: number | null,
  totalMs: number,
  clips: number,
): { title: string; note: string } {
  const upTo = shortTime(limitMs ?? 0);
  const of = totalMs > 0 ? ` de ${shortTime(totalMs)}` : "";
  if (phase === "running")
    return {
      title: `Transcrevendo: texto pronto até ${upTo}${of}`,
      note: "Você já pode marcar recortes. O limite avança sozinho a cada janela de 10 min, sem mover o player.",
    };
  if (phase === "interrupted")
    return {
      title: `Interrompida: texto pronto até ${upTo}${of}`,
      note: "O servidor reiniciou. As janelas prontas foram mantidas e você pode continuar marcando.",
    };
  if (phase === "failed")
    return {
      title: `A transcrição falhou: texto pronto até ${upTo}`,
      note: "O que já está pronto é reaproveitado ao tentar de novo, e você pode continuar marcando.",
    };
  if (phase === "stopped")
    return {
      title: `Transcrição parada: texto pronto até ${upTo}${of}`,
      note: "Você pode continuar marcando. Tente de novo para transcrever o restante.",
    };
  const kept =
    clips === 1
      ? "Seu recorte foi mantido com os mesmos tempos."
      : clips > 1
        ? `Seus ${clips} recortes foram mantidos com os mesmos tempos.`
        : "";
  return { title: "Transcrição completa", note: `${kept} Gerar, sugerir e Cortes e legenda estão liberados.`.trim() };
}

/** Text of the limit note under the transcript. */
export function limitNote(timeMs: number, limitMs: number, running: boolean): string {
  if (timeMs > limitMs) return "O ponto atual ainda não tem texto: marque de ouvido, usando o volume e as reações.";
  return running ? "O restante aparece aqui sozinho." : "Tente de novo para continuar.";
}
