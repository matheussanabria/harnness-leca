// Status of an unfinished transcription above the marking screen (EP-28.11): running, interrupted, failed or complete.
import { partialPhase, partialStatus, percentReady } from "../../features/video/partial-model.ts";
import type { TranscriptText } from "./useTranscriptText.ts";
import type { VideoModel } from "./useVideo.ts";

const ICONS = {
  running: "fa-spinner",
  interrupted: "fa-triangle-exclamation",
  failed: "fa-circle-xmark",
  stopped: "fa-circle-pause",
  done: "fa-circle-check",
} as const;

export function PartialStatus({ m, text, clips }: { m: VideoModel; text: TranscriptText; clips: number | null }) {
  const job = m.jobKind === "transcribe" ? m.job : null;
  const phase = partialPhase(job?.status, text.limitMs);
  const totalMs = text.overview?.durationMs ?? m.state?.sourceDurationMs ?? 0;
  const { title, note } = partialStatus(phase, text.limitMs, totalMs, clips ?? 0);
  const percent = percentReady(text.limitMs, totalMs);
  const source = m.state?.sources[0] ?? "";
  const retry = () =>
    job?.status === "interrupted"
      ? void m.retry(job.id, "transcribe")
      : void m.run("transcribe", () => m.api.startJob(m.videoId, { kind: "transcribe", source }));

  return (
    <section className={`vp-card vc-status vc-status-${phase}`} aria-live="polite">
      <div className="vp-title">
        <h2>
          <i className={`fa-solid ${ICONS[phase]}`} aria-hidden="true" /> {title}
        </h2>
        <div className="vp-row">
          {phase === "running" && job && (
            <button type="button" onClick={() => void m.api.cancel(job.id)}>
              Cancelar transcrição
            </button>
          )}
          {(phase === "interrupted" || phase === "failed" || phase === "stopped") && (
            <button type="button" className="vp-primary" onClick={retry}>
              <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Tentar de novo
            </button>
          )}
          {phase === "interrupted" && job && (
            <button type="button" onClick={() => void m.discard(job.id)}>
              Descartar
            </button>
          )}
        </div>
      </div>
      {phase !== "done" && (
        <div
          className="vp-bar"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Transcrição"
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      )}
      <p className="vp-mute">{note}</p>
      {phase === "failed" && job?.error && (
        <details className="vp-mute">
          <summary>Ver detalhes</summary>
          {job.error}
        </details>
      )}
    </section>
  );
}
