// A pending suggestion of the list: title, times, the AI's score, reason and hook; Aceitar, Descartar, Pré-visualizar.
import { type Clip, secondsText, stamp } from "../../features/video/clips-model.ts";
import { TARGETS } from "../../features/video/model.ts";
import { scoreLabel } from "../../features/video/suggest-model.ts";
import { SuggestedNote } from "./SuggestedNote.tsx";
import type { ClipOps } from "./useClipOps.ts";

interface Props {
  clip: Clip;
  n: number;
  ops: ClipOps;
  previewing: boolean;
}

export function SuggestedItem({ clip, n, ops, previewing }: Props) {
  const s = clip.suggestion;
  const label = s ? scoreLabel(s.score) : null;
  const title = clip.title || s?.title || "Candidato do sistema";
  return (
    <li className={`vc-clip vc-pending${previewing ? " vc-current" : ""}`} aria-label={`Recorte sugerido ${n}`}>
      <div className="vc-clip-head">
        <span className="vc-badge vc-sug">Sugerido</span>
        <b>{title}</b>
        <span className="vc-mute">
          {stamp(clip.startMs)} – {stamp(clip.endMs)} · {secondsText(clip.endMs - clip.startMs)}
        </span>
      </div>
      {s && label && (
        <div>
          <span className={`vc-score vc-${label.tone}`}>
            <i className="fa-solid fa-star" aria-hidden="true" /> {s.score}/10 · {label.text}
          </span>{" "}
          <span className="vc-mute">nota da IA, não garante alcance</span>
        </div>
      )}
      {s && <SuggestedNote s={s} />}
      <div className="vc-mute">{TARGETS.find((t) => t.id === clip.target)?.label ?? clip.target}</div>
      <div className="vc-acts">
        <button type="button" className="vp-primary" onClick={() => ops.accept(clip.id)}>
          <i className="fa-solid fa-check" aria-hidden="true" /> Aceitar
        </button>
        <button type="button" onClick={() => ops.discard(clip.id)}>
          <i className="fa-solid fa-xmark" aria-hidden="true" /> Descartar
        </button>
        <button type="button" onClick={() => ops.preview(clip.id)}>
          <i className="fa-solid fa-play" aria-hidden="true" /> Pré-visualizar
        </button>
      </div>
    </li>
  );
}
