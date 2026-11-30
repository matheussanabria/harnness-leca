// One clip of the batch: state, progress while it runs, the friendly error with details, or the finished file.
import { useState } from "react";
import {
  friendlyError,
  type BatchItem as Item,
  type ItemStatus,
  itemActions,
} from "../../features/video/batch-model.ts";
import { TARGETS } from "../../features/video/model.ts";
import { BatchItemDone } from "./BatchItemDone.tsx";

interface Props {
  item: Item;
  n: number;
  fileUrl: (name: string) => string;
  disabled: boolean;
  onApprove: (item: Item) => void;
  onRetry: (clipId: string) => void;
}

const STATUS: Record<ItemStatus, { icon: string; label: string }> = {
  queued: { icon: "fa-clock", label: "Na fila" },
  running: { icon: "fa-spinner fa-spin", label: "Renderizando" },
  done: { icon: "fa-circle-check", label: "Pronto" },
  error: { icon: "fa-circle-xmark", label: "Erro" },
  cancelled: { icon: "fa-ban", label: "Cancelado" },
};

export function BatchItem({ item, n, fileUrl, disabled, onApprove, onRetry }: Props) {
  const [details, setDetails] = useState(false);
  const actions = itemActions(item);
  const status = STATUS[item.status];
  const target = TARGETS.find((t) => t.id === item.target)?.short ?? item.target;
  const seconds = item.durationMs ? ` · ${Math.round(item.durationMs / 1000)} s` : "";
  const tone = item.status === "error" ? " vb-err" : actions.approved ? " vb-apr" : "";
  return (
    <li className={`vb-item${tone}`} aria-label={`Recorte ${n}: ${item.title}`}>
      <div className="vb-head">
        <b>
          {n}. {item.title || "Sem título"}
        </b>
        <span className="vp-mute">
          {target}
          {seconds}
        </span>
        <span className={`vb-st vb-st-${item.status}`}>
          <i className={`fa-solid ${status.icon}`} aria-hidden="true" /> {status.label}
        </span>
      </div>
      {item.status === "queued" && <div className="vp-mute vb-small">Aguardando os recortes anteriores.</div>}
      {item.status === "running" && (
        <div className="vb-bar vb-wait" role="progressbar" aria-label={`Recorte ${n} em andamento`}>
          <span />
        </div>
      )}
      {item.status === "cancelled" && <div className="vp-mute vb-small">Cancelado. Sem arquivo.</div>}
      {item.status === "error" && (
        <>
          <div className="vb-check vp-bad" role="note">
            <i className="fa-solid fa-circle-xmark" aria-hidden="true" />
            <span>{friendlyError(item.code)} Os outros recortes não foram afetados.</span>
          </div>
          <div className="vb-acts">
            <button type="button" className="vp-primary" disabled={disabled} onClick={() => onRetry(item.clipId)}>
              <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Tentar este de novo
            </button>
            {actions.details && (
              <button type="button" aria-expanded={details} onClick={() => setDetails(!details)}>
                <i className="fa-solid fa-circle-info" aria-hidden="true" />{" "}
                {details ? "ocultar detalhes" : "ver detalhes"}
              </button>
            )}
          </div>
          {details && (
            <pre className="vb-tech">
              {item.code ? `código: ${item.code}\n` : ""}
              {item.error ?? ""}
            </pre>
          )}
        </>
      )}
      {item.status === "done" && (
        <BatchItemDone item={item} actions={actions} n={n} fileUrl={fileUrl} onApprove={onApprove} />
      )}
    </li>
  );
}
