// Finished clip of the batch: its file, the check result, play it and approve this file only.
import { useState } from "react";
import { type BatchItem, checkSummary, type ItemActions } from "../../features/video/batch-model.ts";

interface Props {
  item: BatchItem;
  actions: ItemActions;
  n: number;
  fileUrl: (name: string) => string;
  onApprove: (item: BatchItem) => void;
}

const ICONS = { ok: "fa-circle-check", warn: "fa-triangle-exclamation", bad: "fa-circle-xmark" } as const;
const TONES = { ok: "vp-ok", warn: "vp-warn", bad: "vp-bad" } as const;
const inside = (path: string) => path.replace(/^saida\//, "");

export function BatchItemDone({ item, actions, n, fileUrl, onApprove }: Props) {
  const [watching, setWatching] = useState(false);
  const [watched, setWatched] = useState(false);
  const output = item.output ?? "";
  const summary = checkSummary(item.check);
  const problems = item.check?.problems.filter((p) => p.message) ?? [];
  return (
    <>
      <div className="vb-path">{output}</div>
      <div className={`vb-check ${TONES[summary.tone]}`}>
        <i className={`fa-solid ${ICONS[summary.tone]}`} aria-hidden="true" />
        <span>Conferência: {summary.text}</span>
      </div>
      {problems.length > 0 && (
        <ul className="vb-problems vp-mute">
          {problems.map((p) => (
            <li key={`${p.id}-${p.message}`}>{p.message}</li>
          ))}
        </ul>
      )}
      {(item.check?.report || item.check?.sheet) && (
        <div className="vb-links">
          {item.check.report && (
            <a href={fileUrl(inside(item.check.report))} target="_blank" rel="noreferrer">
              <i className="fa-solid fa-file-lines" aria-hidden="true" /> Relatório da conferência
            </a>
          )}
          {item.check.sheet && (
            <a href={fileUrl(inside(item.check.sheet))} target="_blank" rel="noreferrer">
              <i className="fa-solid fa-table-cells" aria-hidden="true" /> Folha de contato
            </a>
          )}
        </div>
      )}
      <div className="vb-acts">
        <button type="button" aria-expanded={watching} onClick={() => setWatching(!watching)}>
          <i className="fa-solid fa-play" aria-hidden="true" /> Assistir
        </button>
        {actions.approved && (
          <>
            <span className="vb-badge">
              <i className="fa-solid fa-circle-check" aria-hidden="true" /> Aprovado
            </span>
            <span className="vp-mute vb-small">A aprovação vale só para este arquivo.</span>
          </>
        )}
        {actions.approve && (
          <>
            <label className="vb-watched">
              <input type="checkbox" checked={watched} onChange={(e) => setWatched(e.target.checked)} /> Assisti ao
              vídeo inteiro
            </label>
            <button
              type="button"
              className="vp-primary"
              disabled={!watched}
              title={watched ? undefined : "Marque que assistiu ao vídeo para aprovar"}
              aria-label={`Aprovar o recorte ${n}`}
              onClick={() => onApprove(item)}
            >
              <i className="fa-solid fa-check" aria-hidden="true" /> Aprovar
            </button>
          </>
        )}
      </div>
      {watching && (
        // biome-ignore lint/a11y/useMediaCaption: the captions are burned into the picture by the render
        <video
          className="vb-video"
          src={fileUrl(inside(output))}
          controls
          preload="metadata"
          aria-label={`Recorte ${n} renderizado`}
        />
      )}
    </>
  );
}
