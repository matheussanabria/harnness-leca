import type { Job } from "../../features/video/api.ts";
import { interruptedSummary } from "../../features/video/model.ts";
import type { VideoModel } from "./useVideo.ts";

/** Notice of a job the server stopped (restart): retry it or discard it. EP-28.09. */
export function InterruptedNotice({ m, job, title }: { m: VideoModel; job: Job; title: string }) {
  const summary = interruptedSummary(job, m.state?.transcriptResume ?? null);
  const kind = job.kind ?? m.jobKind;
  return (
    <section className="vp-card vp-paused" aria-live="polite">
      <div className="vp-title">
        <h2>{title}</h2>
        <span className="vp-badge-warn">
          <i className="fa-solid fa-circle-pause" aria-hidden="true" /> Interrompido
        </span>
      </div>
      {summary.windows && (
        <>
          <p className="vp-mute">
            Janelas de 10 min: {summary.windows.kept} de {summary.windows.total} prontas
          </p>
          <div
            className="vp-bar vp-kept"
            role="progressbar"
            aria-valuenow={summary.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Janelas prontas da transcrição"
          >
            <span style={{ width: `${summary.percent}%` }} />
          </div>
        </>
      )}
      <p>{summary.message}</p>
      <div className="vp-row">
        <button type="button" className="vp-primary" onClick={() => void m.retry(job.id, kind)}>
          <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Tentar de novo
        </button>
        <button type="button" onClick={() => void m.discard(job.id)}>
          <i className="fa-solid fa-xmark" aria-hidden="true" /> Descartar
        </button>
      </div>
    </section>
  );
}
