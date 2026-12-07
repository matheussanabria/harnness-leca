// "Enquadramento no tempo" of the editor (EP-37.05): the points where the vertical frame changes position, added at the
// player time. Only for the vertical view; a horizontal destination has no frame to move.
import type { Clip } from "../../features/video/clips-model.ts";
import {
  addKey,
  framePositionAt,
  keysOf,
  keyTime,
  MAX_KEYS,
  POSITIONS,
  removeKey,
  setKeyX,
} from "../../features/video/crop-keys.ts";
import type { ClipOps } from "./useClipOps.ts";

interface Props {
  clip: Clip;
  /** Player time in the source, in ms. */
  timeMs: number;
  ops: ClipOps;
}

export function CropKeysPanel({ clip, timeMs, ops }: Props) {
  const keys = keysOf(clip);
  const length = clip.endMs - clip.startMs;
  const now = Math.min(Math.max(0, timeMs - clip.startMs), Math.max(0, length - 1));
  const full = keys.length >= MAX_KEYS && !keys.some((k) => k.atMs === now);
  const add = (x: number) => {
    const patch = addKey(clip, now, x);
    if (patch) ops.patch(clip.id, patch);
  };
  return (
    <section className="vce-keys" aria-label="Enquadramento no tempo">
      <h3 className="vce-h">Enquadramento no tempo</h3>
      <div className="vce-keystrip" aria-hidden="true">
        {keys.map((k) => (
          <span
            key={k.atMs}
            className="vce-keydot"
            style={{ left: `${(k.atMs / length) * 100}%` }}
            title={`${keyTime(k.atMs)}, ${Math.round(k.x * 100)}%`}
          />
        ))}
        <span className="vce-keyhead" style={{ left: `${(now / length) * 100}%` }} aria-hidden="true" />
      </div>
      {keys.length === 0 ? (
        <p className="vp-mute vc-small">
          Sem pontos: o quadro fica parado em {Math.round(framePositionAt(clip, timeMs) * 100)}%. Adicione um ponto para
          mudar de posição no meio do corte.
        </p>
      ) : (
        <ul className="vce-keyrows" aria-label="Pontos de enquadramento">
          {keys.map((k) => (
            <li key={k.atMs}>
              <b>{keyTime(k.atMs)}</b>
              <span className="vp-mute vc-small">muda para</span>
              <fieldset className="vce-seg" aria-label={`Posição do ponto ${keyTime(k.atMs)}`}>
                {POSITIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={Math.abs(k.x - p.x) < 0.001}
                    onClick={() => ops.patch(clip.id, setKeyX(clip, k.atMs, p.x))}
                  >
                    {p.label}
                  </button>
                ))}
              </fieldset>
              <input
                type="range"
                className="vce-pct-range"
                min={0}
                max={100}
                step={1}
                value={Math.round(k.x * 100)}
                aria-label={`Posição do ponto ${keyTime(k.atMs)} em porcentagem`}
                onChange={(e) => ops.patch(clip.id, setKeyX(clip, k.atMs, Number(e.target.value) / 100))}
              />
              <label className="vce-pct">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(k.x * 100)}
                  aria-label={`Porcentagem do ponto ${keyTime(k.atMs)}`}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (e.target.value !== "" && Number.isFinite(v)) {
                      ops.patch(clip.id, setKeyX(clip, k.atMs, Math.min(100, Math.max(0, v)) / 100));
                    }
                  }}
                />
                <span aria-hidden="true">%</span>
              </label>
              <button
                type="button"
                aria-label={`Remover ponto ${keyTime(k.atMs)}`}
                onClick={() => ops.patch(clip.id, removeKey(clip, k.atMs))}
              >
                <i className="fa-solid fa-trash" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="vc-ctl">
        <button type="button" className="vp-primary" disabled={full} onClick={() => add(framePositionAt(clip, timeMs))}>
          <i className="fa-solid fa-plus" aria-hidden="true" /> Adicionar ponto em {keyTime(now)}
        </button>
        <button type="button" disabled={full} onClick={() => add(1)}>
          <i className="fa-solid fa-video" aria-hidden="true" /> Facecam neste ponto
        </button>
        {full && <span className="vp-mute vc-small">Máximo de {MAX_KEYS} pontos.</span>}
      </div>
      <p className="vp-mute vc-small">
        <i className="fa-solid fa-circle-info" aria-hidden="true" /> "Facecam" coloca o quadro à direita, onde a facecam
        costuma ficar. Se a sua live tiver outro layout, arraste o quadro na imagem. A mudança de posição leva menos de
        meio segundo.
      </p>
    </section>
  );
}
