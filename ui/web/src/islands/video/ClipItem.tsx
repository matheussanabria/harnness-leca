// One clip of the list: destination, title, warnings, nudges, preview and remove. Pending suggestions ask first.
import { type Clip, clipWarnings, MAX_TITLE, secondsText, stamp } from "../../features/video/clips-model.ts";
import { destinationsOf, setMainDestination } from "../../features/video/destinations.ts";
import { TARGETS, targetRangeText } from "../../features/video/model.ts";
import { afterLimit } from "../../features/video/partial-model.ts";
import { ClipEditor, type EditorSource } from "./ClipEditor.tsx";
import { ClipNudges } from "./ClipNudges.tsx";
import { PlatformOutputs } from "./PlatformOutputs.tsx";
import { SuggestedItem } from "./SuggestedItem.tsx";
import { SuggestedNote } from "./SuggestedNote.tsx";
import type { ClipOps } from "./useClipOps.ts";

interface Props {
  clip: Clip;
  n: number;
  all: Clip[];
  ops: ClipOps;
  previewing: boolean;
  /** How far the text goes while the transcription is unfinished. */
  limitMs?: number | null;
  /** The editor of the card (EP-37.02): shown while `open`. Without it the card has no editor. */
  editor?: EditorSource;
  open?: boolean;
  onToggle?: (id: string) => void;
}

const rangeText = (c: Clip) => `${stamp(c.startMs)} – ${stamp(c.endMs)}`;

export function ClipItem({ clip, n, all, ops, previewing, limitMs = null, editor, open = false, onToggle }: Props) {
  const warnings = clipWarnings(clip, clip.target, all);
  const range = warnings.some((w) => w.code !== "overlap");
  const suggested = clip.origin === "suggested";
  const badge = !suggested ? "Manual" : clip.state === "accepted" ? "Sugerido, aceito" : "Sugerido";

  if (clip.state === "pending") return <SuggestedItem clip={clip} n={n} ops={ops} previewing={previewing} />;
  return (
    <li className={`vc-clip${previewing ? " vc-current" : ""}`} aria-label={`Recorte ${n}`}>
      <div className="vc-clip-head">
        <span className={`vc-badge${suggested ? " vc-sug" : ""}`}>{badge}</span>
        <b>Recorte {n}</b>
        <span className="vc-mute">{rangeText(clip)} · </span>
        <b className={range ? "vc-warn" : ""}>{secondsText(clip.endMs - clip.startMs)}</b>
      </div>
      {afterLimit(clip.endMs, limitMs) && (
        <div className="vc-notext" role="note">
          <span className="vp-badge-warn">Sem texto ainda</span>{" "}
          <span className="vc-mute">Tempos do player mantidos. O texto aparece quando a janela chegar.</span>
        </div>
      )}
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
            onChange={(e) => ops.patch(clip.id, setMainDestination(clip, e.target.value))}
          >
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.short}, {targetRangeText(t)}
                {t.horizontal ? " (16:9)" : " (9:16)"}
              </option>
            ))}
          </select>
          {destinationsOf(clip).length > 1 && (
            <span className="vc-mute vc-small-text">
              <i className="fa-solid fa-film" aria-hidden="true" /> + {destinationsOf(clip).length - 1} destino(s) no
              editor
            </span>
          )}
        </div>
      </div>
      {warnings.map((w) => (
        <div key={w.code + (w.otherId ?? "")} className="vc-warnline" role="note">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
          <span>{w.message}</span>
        </div>
      ))}
      <PlatformOutputs clip={clip} />
      {clip.suggestion && <SuggestedNote s={clip.suggestion} />}
      <ClipNudges clipId={clip.id} onMove={ops.move} onSnap={ops.snap} />
      {open && editor && <ClipEditor clip={clip} source={editor} ops={ops} />}
      <div className="vc-acts">
        {editor && onToggle && (
          <button type="button" aria-expanded={open} onClick={() => onToggle(clip.id)}>
            <i className={`fa-solid ${open ? "fa-chevron-up" : "fa-sliders"}`} aria-hidden="true" />{" "}
            {open ? "Fechar editor" : "Abrir editor"}
          </button>
        )}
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
