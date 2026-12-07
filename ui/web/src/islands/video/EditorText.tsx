// Transcript of the stretch of one open card (EP-37.02): the clip words highlighted, a click goes to the word.
import { useMemo } from "react";
import { wordAt, wordsAround } from "../../features/video/clip-editor.ts";
import type { Clip, Word } from "../../features/video/clips-model.ts";

interface Props {
  clip: Clip;
  words: Word[];
  timeMs: number;
  onSeek: (ms: number) => void;
  /** The transcript can be minimised (EP-37.08). */
  open: boolean;
  onToggle: () => void;
}

export function EditorText({ clip, words, timeMs, onSeek, open, onToggle }: Props) {
  const list = useMemo(() => wordsAround(words, clip), [words, clip.startMs, clip.endMs]);
  const now = wordAt(list, timeMs);
  return (
    <div className={`vce-text${open ? "" : " vce-text-min"}`}>
      <h3 className="vce-text-head">
        <span>
          <i className="fa-regular fa-closed-captioning" aria-hidden="true" /> Transcrição do trecho
          {open ? " (clique numa palavra)" : ""}
        </span>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <i className={`fa-solid ${open ? "fa-chevron-up" : "fa-chevron-down"}`} aria-hidden="true" />{" "}
          {open ? "Minimizar" : "Mostrar"}
        </button>
      </h3>
      {!open ? null : list.length === 0 ? (
        <p className="vp-mute vc-small">Sem texto neste trecho (ainda não transcrito, ou sem fala).</p>
      ) : (
        <p className="vce-words">
          {list.map((t, k) => (
            <span key={t.index}>
              <button
                type="button"
                className={`vce-w${t.inside ? " vce-in" : ""}${k === now ? " vce-now" : ""}`}
                aria-label={`${t.word.text}, ir para ${Math.floor(t.word.startMs / 1000)} segundos`}
                onClick={() => onSeek(t.word.startMs)}
              >
                {t.word.text}
              </button>{" "}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
