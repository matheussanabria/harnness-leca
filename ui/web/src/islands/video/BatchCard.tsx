// The batch of clips on screen (EP-28.05): overall progress, cancel, every clip and the way back to the list.
import { useEffect, useRef } from "react";
import { clampPercent, headline, overallText, retryable } from "../../features/video/batch-model.ts";
import { BatchCancel } from "./BatchCancel.tsx";
import { BatchItem } from "./BatchItem.tsx";
import type { BatchData } from "./useBatch.ts";
import type { VideoModel } from "./useVideo.ts";
import "./batch.css";

interface Props {
  m: VideoModel;
  data: BatchData;
  /** Summed duration of the clips in the batch, for the overall progress text. */
  totalMs: number;
  focusHeading: boolean;
  onBack: () => void;
}

const ICONS = { "": "fa-spinner fa-spin", ok: "fa-circle-check", warn: "fa-triangle-exclamation" } as const;

export function BatchCard({ m, data, totalMs, focusHeading, onBack }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusHeading) title.current?.focus();
  }, [focusHeading]);
  const items = data.batch?.items ?? [];
  const line = headline(items);
  const again = retryable(items);
  const cancelled = items.some((i) => i.status === "cancelled");
  const percent = clampPercent(data.percent);
  const fileUrl = (name: string) => m.api.fileUrl(m.videoId, name);
  return (
    <section className="vb" aria-labelledby="vb-title">
      <h2 id="vb-title" tabIndex={-1} ref={title}>
        <i className="fa-solid fa-layer-group" aria-hidden="true" /> Lote de recortes
      </h2>
      <div className={`vb-line ${line.tone}`} role="status" aria-live="polite" aria-atomic="true">
        <i className={`fa-solid ${ICONS[line.tone]}`} aria-hidden="true" /> {line.text}
      </div>
      {data.note && (
        <p className="vp-ok" role="status">
          <i className="fa-solid fa-circle-check" aria-hidden="true" /> {data.note}
        </p>
      )}
      {data.active && (
        <div className="vp-card vb-overall">
          <div className="vp-mute">
            Progresso total <b>{overallText(percent, totalMs)}</b>
          </div>
          <div
            className="vb-bar vb-big"
            role="progressbar"
            aria-label="Progresso do lote"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="vb-note">
            <i className="fa-solid fa-door-open" aria-hidden="true" />
            <span>Você pode sair desta tela: o lote continua e o resultado fica aqui quando voltar.</span>
          </p>
          <BatchCancel onCancel={() => void data.cancel()} />
        </div>
      )}
      {!data.active && cancelled && (
        <p className="vb-note">
          <i className="fa-solid fa-folder-closed" aria-hidden="true" />
          <span>
            Nenhum arquivo parcial ficou em <b>saída/</b>. Os recortes que já estavam prontos continuam disponíveis.
          </span>
        </p>
      )}
      <ul className="vb-items" aria-label="Recortes do lote">
        {items.map((item, i) => (
          <BatchItem
            key={item.clipId}
            item={item}
            n={i + 1}
            fileUrl={fileUrl}
            disabled={data.busy || data.active}
            onApprove={(it) => void data.approve(it)}
            onRetry={(id) => void data.retry([id])}
          />
        ))}
      </ul>
      {data.refusal && (
        <p className="vp-bad" role="alert">
          {data.refusal}
        </p>
      )}
      {!data.active && (
        <div className="vb-acts vb-foot">
          {again.length > 0 && (
            <button type="button" className="vp-primary" disabled={data.busy} onClick={() => void data.retry()}>
              <i className="fa-solid fa-rotate-right" aria-hidden="true" />{" "}
              {cancelled ? "Gerar os cancelados" : `Tentar os ${again.length} com erro de novo`}
            </button>
          )}
          <button type="button" onClick={onBack}>
            <i className="fa-solid fa-arrow-left" aria-hidden="true" /> Voltar à lista de recortes
          </button>
        </div>
      )}
    </section>
  );
}
