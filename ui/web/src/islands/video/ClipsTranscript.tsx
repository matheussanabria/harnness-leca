// Transcript of the "Recortes" step: click to seek, drag over words or Shift+click to create a clip.
import { useMemo, useState } from "react";
import { stamp, type Word } from "../../features/video/clips-model.ts";
import { firstWordAt, paragraphs } from "../../features/video/clips-view.ts";
import { textTimeMs } from "../../features/video/partial-model.ts";
import { TranscriptLimit } from "./TranscriptLimit.tsx";
import type { ClipsData } from "./useClips.ts";

interface Props {
  data: ClipsData;
  timeMs: number;
  mark: number | null;
  onSeek: (ms: number) => void;
  onCreate: (i: number, j: number, how: string) => void;
}

const BLOCK_MS = 180_000;
const hms = (ms: number) => stamp(ms).slice(0, -2);

export function ClipsTranscript({ data, timeMs, mark, onSeek, onCreate }: Props) {
  const { words, items, limitMs } = data;
  const [anchor, setAnchor] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  // Only about nine minutes around the playhead are drawn, so a 2 h recording stays light.
  // Past the transcribed limit the last text stays on screen.
  const base = Math.floor(textTimeMs(timeMs, limitMs) / BLOCK_MS) * BLOCK_MS;
  const from = firstWordAt(words, base - BLOCK_MS);
  const to = firstWordAt(words, base + 2 * BLOCK_MS);
  const paras = useMemo(() => paragraphs(words, from, to), [words, from, to]);
  const sel = drag ? [Math.min(drag.a, drag.b), Math.max(drag.a, drag.b)] : null;

  const classOf = (w: Word, i: number) => {
    const inClip = items.some((c) => w.startMs >= c.startMs && w.endMs <= c.endMs);
    const inMark = mark !== null && w.startMs >= mark && w.endMs <= timeMs;
    const selected = sel !== null && i >= (sel[0] ?? 0) && i <= (sel[1] ?? -1);
    return `vc-w${inClip || inMark ? " vc-inc" : ""}${selected ? " vc-sel" : ""}`;
  };
  const indexOf = (target: EventTarget) => {
    const el = (target as HTMLElement).closest<HTMLElement>("[data-i]");
    return el ? Number(el.dataset.i) : null;
  };
  const finish = () => {
    if (drag && drag.a !== drag.b) onCreate(drag.a, drag.b, "arrastando sobre as palavras");
    setDrag(null);
  };

  const nearLimit = limitMs !== null && base + 2 * BLOCK_MS >= limitMs;
  if (!words.length && limitMs === null) return <p className="vc-mute">Sem palavras: transcreva o vídeo primeiro.</p>;
  return (
    // biome-ignore-start lint/a11y: pointer shortcut; the keyboard route is I and O on the player
    <div
      className="vc-text"
      onMouseDown={(e) => {
        const i = indexOf(e.target);
        if (i !== null && !e.shiftKey) setDrag({ a: i, b: i });
      }}
      onMouseOver={(e) => {
        const i = indexOf(e.target);
        if (drag && i !== null && i !== drag.b) setDrag({ ...drag, b: i });
      }}
      onMouseUp={finish}
      onMouseLeave={() => setDrag(null)}
      onClick={(e) => {
        const i = indexOf(e.target);
        if (i === null || (drag && drag.a !== drag.b)) return;
        if (e.shiftKey && anchor !== null) {
          onCreate(anchor, i, "palavras selecionadas");
          return setAnchor(null);
        }
        setAnchor(i);
        onSeek((words[i] as Word).startMs);
      }}
    >
      {paras.map((p) => (
        <div key={p.from}>
          {p.silence && (
            <p className="vc-silence">
              <i className="fa-solid fa-volume-xmark" aria-hidden="true" /> Sem fala de {hms(p.silence.startMs)} a{" "}
              {hms(p.silence.endMs)} ({Math.round((p.silence.endMs - p.silence.startMs) / 1000)} s). Aqui a marcação
              mantém o tempo do player.
            </p>
          )}
          <p className="vc-para">
            <button
              type="button"
              className="vc-ts"
              aria-label={`Ir para ${stamp((words[p.from] as Word).startMs)}`}
              onClick={(e) => {
                e.stopPropagation();
                onSeek((words[p.from] as Word).startMs);
              }}
            >
              {hms((words[p.from] as Word).startMs)}
            </button>
            {words.slice(p.from, p.to).map((w, k) => (
              <span key={p.from + k}>
                <span className={classOf(w, p.from + k)} data-i={p.from + k}>
                  {w.text}
                </span>{" "}
              </span>
            ))}
          </p>
        </div>
      ))}
      {nearLimit && <TranscriptLimit timeMs={timeMs} limitMs={limitMs} running={data.transcribing} onSeek={onSeek} />}
    </div>
    // biome-ignore-end lint/a11y: pointer shortcut
  );
}
