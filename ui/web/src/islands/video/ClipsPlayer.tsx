// Player of the "Recortes" step: the recording, the preview bar, transport buttons, margin and the live message.
import { type Clip, stamp } from "../../features/video/clips-model.ts";
import type { Tone } from "./useClipOps.ts";
import type { Player } from "./usePlayer.ts";

interface Props {
  player: Player;
  src: string;
  items: Clip[];
  totalMs: number;
  marginMs: number;
  onMargin: (ms: number) => void;
  onMarkIn: () => void;
  onMarkOut: () => void;
  onStopPreview: () => void;
  live: { text: string; tone: Tone };
}

const ICONS: Record<Tone, string> = {
  "": "",
  ok: "fa-circle-check vp-ok",
  warn: "fa-circle-info vp-warn",
  bad: "fa-circle-xmark vp-bad",
};

export function ClipsPlayer({
  player,
  src,
  items,
  totalMs,
  marginMs,
  onMargin,
  onMarkIn,
  onMarkOut,
  onStopPreview,
  live,
}: Props) {
  const { bind, timeMs, playing, preview } = player;
  const previewN = preview ? items.findIndex((c) => c.id === preview.id) + 1 : 0;
  const percent = preview
    ? Math.round(((timeMs - preview.startMs) / Math.max(1, preview.endMs - preview.startMs)) * 100)
    : 0;
  const margin = (marginMs / 1000).toFixed(1).replace(".", ",");
  return (
    <div>
      <div className="vc-player">
        <video {...bind} src={src} preload="metadata" aria-label="Fonte do vídeo" />
        {preview && (
          <div className="vc-pvbar">
            <span>
              <i className="fa-solid fa-eye" aria-hidden="true" /> Pré-visualizando só o Recorte {previewN}:{" "}
              {stamp(preview.startMs)} a {stamp(preview.endMs)} ({Math.max(0, Math.min(100, percent))}%)
            </span>
            <button type="button" onClick={onStopPreview}>
              <i className="fa-solid fa-stop" aria-hidden="true" /> Parar
            </button>
          </div>
        )}
        <span className="vc-time" aria-hidden="true">
          {stamp(timeMs)} / {stamp(totalMs)}
        </span>
      </div>
      {player.failed && (
        <p className="vp-bad" role="alert">
          Não foi possível carregar ou tocar o vídeo. A marcação por palavras continua funcionando.
        </p>
      )}
      <div className="vc-ctl">
        <button type="button" onClick={player.toggle}>
          <i className={`fa-solid ${playing ? "fa-pause" : "fa-play"}`} aria-hidden="true" />{" "}
          <span>{playing ? "Pausar" : "Reproduzir"}</span> <kbd>Espaço</kbd>
        </button>
        <button type="button" aria-label="Voltar 5 segundos" onClick={() => player.seek(timeMs - 5000)}>
          <i className="fa-solid fa-backward" aria-hidden="true" /> 5 s
        </button>
        <button type="button" aria-label="Avançar 5 segundos" onClick={() => player.seek(timeMs + 5000)}>
          5 s <i className="fa-solid fa-forward" aria-hidden="true" />
        </button>
        <span className="vc-grow" />
        <button type="button" className="vp-primary" onClick={onMarkIn}>
          <i className="fa-solid fa-flag" aria-hidden="true" /> Marcar início <kbd>I</kbd>
        </button>
        <button type="button" className="vp-primary" onClick={onMarkOut}>
          <i className="fa-solid fa-flag-checkered" aria-hidden="true" /> Marcar fim <kbd>O</kbd>
        </button>
      </div>
      <div className="vc-ctl">
        <label className="vc-fold" htmlFor="vc-fold">
          Folga: {margin} s
        </label>
        <input
          type="range"
          id="vc-fold"
          min={0}
          max={1000}
          step={100}
          value={marginMs}
          aria-describedby="vc-fold-help"
          onChange={(e) => onMargin(Number(e.target.value))}
        />
        <span className="vp-mute vc-small" id="vc-fold-help">
          Vale para novas marcações. Setas: ±1 s (Shift: ±10 s).
        </span>
      </div>
      <div className={`vc-live ${live.tone}`} role="status" aria-live="polite" aria-atomic="true">
        {live.tone && <i className={`fa-solid ${ICONS[live.tone]}`} aria-hidden="true" />} {live.text}
      </div>
    </div>
  );
}
