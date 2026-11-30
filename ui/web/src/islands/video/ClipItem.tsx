// One clip of the list: destination, title, warnings, nudges, preview and remove. Pending suggestions ask first.
import { type Clip, clipWarnings, MAX_TITLE, secondsText, stamp } from "../../features/video/clips-model.ts";
import { TARGETS, targetRangeText } from "../../features/video/model.ts";
import { ClipNudges } from "./ClipNudges.tsx";
import type { ClipOps } from "./useClipOps.ts";

interface Props {
  clip: Clip;
  n: number;
  all: Clip[];
  ops: ClipOps;
  previewing: boolean;
}

const rangeText = (c: Clip) => `${stamp(c.startMs)} – ${stamp(c.endMs)}`;
const targetLabel = (id: string) => TARGETS.find((t) => t.id === id)?.label ?? id;

export function ClipItem({ clip, n, all, ops, previewing }: Props) {
  const warnings = clipWarnings(clip, clip.target, all);
  const range = warnings.some((w) => w.code !== "overlap");
  const suggested = clip.origin === "suggested";
  const badge = !suggested ? "Manual" : clip.state === "accepted" ? "Sugerido, aceito" : "Sugerido";

  if (clip.state === "pending") {
    return (
      <li className="vc-clip" aria-label={`Recorte sugerido ${n}`}>
        <div className="vc-clip-head">
          <span className="vc-badge vc-sug">{badge}</span>
          <b>{clip.title || "Candidato do sistema"}</b>
          <span className="vc-mute">
            {rangeText(clip)} · {secondsText(clip.endMs - clip.startMs)}
          </span>
        </div>
        <div className="vc-mute">{targetLabel(clip.target)}</div>
        <div className="vc-acts">
          <button type="button" className="vc-primary" onClick={() => ops.accept(clip.id)}>
            <i className="fa-solid fa-check" aria-hidden="true" /> Aceitar
          </button>
          <button type="button" onClick={() => ops.discard(clip.id)}>
            <i className="fa-solid fa-xmark" aria-hidden="true" /> Descartar
          </button>
        </div>
      </li>
    );
  }
  return (
    <li className={`vc-clip${previewing ? " vc-current" : ""}`} aria-label={`Recorte ${n}`}>
      <div className="vc-clip-head">
        <span className={`vc-badge${suggested ? " vc-sug" : ""}`}>{badge}</span>
        <b>Recorte {n}</b>
        <span className="vc-mute">{rangeText(clip)} · </span>
        <b className={range ? "vc-warn" : ""}>{secondsText(clip.endMs - clip.startMs)}</b>
      </div>
      <div className="vc-fields">
        <div>
          <label htmlFor={`vc-t-${clip.id}`}>Título</label>
          <input
            type="text"
            id={`vc-t-${clip.id}`}
            value={clip.title}
            maxLength={MAX_TITLE}
            onChange={(e) => ops.patch(clip.id, { title: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor={`vc-d-${clip.id}`}>Destino</label>
          <select
            id={`vc-d-${clip.id}`}
            value={clip.target}
            onChange={(e) => ops.patch(clip.id, { target: e.target.value })}
          >
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.short}, {targetRangeText(t)}
                {t.horizontal ? " (16:9)" : " (9:16)"}
              </option>
            ))}
          </select>
        </div>
      </div>
      {warnings.map((w) => (
        <div key={w.code + (w.otherId ?? "")} className="vc-warnline" role="note">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
          <span>{w.message}</span>
        </div>
      ))}
      <ClipNudges clipId={clip.id} onMove={ops.move} onSnap={ops.snap} />
      <div className="vc-acts">
        <button type="button" onClick={() => ops.preview(clip.id)}>
          <i className="fa-solid fa-play" aria-hidden="true" /> Pré-visualizar
        </button>
        <button type="button" onClick={() => ops.remove(clip.id)}>
          <i className="fa-solid fa-trash" aria-hidden="true" /> Remover
        </button>
      </div>
    </li>
  );
}
