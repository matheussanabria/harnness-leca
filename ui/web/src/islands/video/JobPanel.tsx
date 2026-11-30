import { jobLabel } from "../../features/video/model.ts";
import { InterruptedNotice } from "./InterruptedNotice.tsx";
import type { VideoModel } from "./useVideo.ts";

/** Progress and cancel of the running job, or its failure. */
export function JobPanel({ m, title }: { m: VideoModel; title: string }) {
  const { job } = m;
  if (!job) return null;
  const busy = job.status === "queued" || job.status === "running";
  if (!busy && job.status === "done") return null;
  if (job.status === "interrupted") return <InterruptedNotice m={m} job={job} title={title} />;
  return (
    <section className="vp-card" aria-live="polite">
      <h2>{title}</h2>
      {busy ? (
        <>
          <div
            className="vp-bar"
            role="progressbar"
            aria-valuenow={job.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={title}
          >
            <span style={{ width: `${job.percent}%` }} />
          </div>
          {job.resumed && (
            <p className="vp-mute">
              <i className="fa-solid fa-rotate" aria-hidden="true" /> Retomado após reinício do servidor.
            </p>
          )}
          <p className="vp-mute">{jobLabel(job)}. Você pode sair desta tela: o trabalho continua.</p>
          <button type="button" onClick={() => void m.api.cancel(job.id)}>
            Cancelar
          </button>
        </>
      ) : (
        <>
          <p className={job.status === "error" ? "vp-bad" : "vp-mute"}>
            {job.status === "cancelled" ? "Cancelado." : job.error}
          </p>
          <button type="button" onClick={m.clearJob}>
            Fechar
          </button>
        </>
      )}
    </section>
  );
}
