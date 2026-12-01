// The "transcribed up to" note at the end of the text while the transcription is unfinished (EP-28.11).
import { limitNote, shortTime } from "../../features/video/partial-model.ts";

interface Props {
  timeMs: number;
  limitMs: number;
  running: boolean;
  onSeek: (ms: number) => void;
}

export function TranscriptLimit({ timeMs, limitMs, running, onSeek }: Props) {
  return (
    <div className="vc-limit" role="note">
      <i className="fa-solid fa-hourglass-half vp-warn" aria-hidden="true" />{" "}
      <b>Transcrito até {shortTime(limitMs)}.</b> {limitNote(timeMs, limitMs, running)}
      <br />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSeek(Math.max(0, limitMs - 30_000));
        }}
      >
        Ir para o fim do texto
      </button>
    </div>
  );
}
