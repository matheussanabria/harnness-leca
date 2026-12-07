// "Layout do vertical" of the editor (EP-37.06): Quadro or Jogo inteiro, and the small facecam window with its corner,
// size, shape and border. Only for the vertical view.
import type { RefObject } from "react";
import type { Clip } from "../../features/video/clips-model.ts";
import {
  CORNERS,
  DEFAULT_FACECAM,
  facecamOf,
  type Layout,
  MAX_BORDER,
  MAX_SIZE,
  MAX_VIEW,
  MIN_SIZE,
  MIN_VIEW,
  patchFacecam,
  SHAPES,
  setFacecamOn,
  setLayout,
  setView,
  viewOf,
} from "../../features/video/layout.ts";
import { ReelsPreview } from "./ReelsPreview.tsx";
import type { ClipOps } from "./useClipOps.ts";

const LAYOUTS: { id: Layout; label: string; text: string }[] = [
  { id: "frame", label: "Quadro (32%)", text: "Recorta um pedaço da imagem, sem faixas." },
  { id: "fit", label: "Jogo inteiro (100%)", text: "A imagem toda na largura, com faixas em cima e embaixo." },
];

interface Props {
  clip: Clip;
  ops: ClipOps;
  timeMs: number;
  video: RefObject<HTMLVideoElement | null>;
}

export function LayoutPanel({ clip, ops, timeMs, video }: Props) {
  const view = viewOf(clip);
  const percent = Math.round(view * 100);
  const preset: Layout | null = view >= MAX_VIEW ? "fit" : view < MIN_VIEW ? "frame" : null;
  const cam = facecamOf(clip);
  const change = (c: Parameters<typeof patchFacecam>[1]) => {
    const patch = patchFacecam(clip, c);
    if (patch) ops.patch(clip.id, patch);
  };
  return (
    <section className="vce-layout" aria-label="Layout do vertical">
      <h3 className="vce-h">Layout do vertical</h3>
      <div className="vce-layout-body">
        <div>
          <ul className="vce-layouts" aria-label="Layouts do vertical">
            {LAYOUTS.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-pressed={preset === l.id}
                  onClick={() => ops.patch(clip.id, setLayout(clip, l.id))}
                >
                  <b>{l.label}</b>
                  <span className="vp-mute vc-small">{l.text}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="vce-view">
            <label htmlFor={`view-${clip.id}`}>
              <b>Largura visível do jogo</b>
            </label>
            <input
              id={`view-${clip.id}`}
              type="range"
              min={MIN_VIEW * 100}
              max={MAX_VIEW * 100}
              step={1}
              value={percent}
              aria-label="Largura visível do jogo em porcentagem"
              onChange={(e) => ops.patch(clip.id, setView(clip, Number(e.target.value) / 100))}
            />
            <input
              type="number"
              min={MIN_VIEW * 100}
              max={MAX_VIEW * 100}
              step={1}
              value={percent}
              aria-label="Porcentagem de largura visível"
              onChange={(e) => {
                if (e.target.value !== "") ops.patch(clip.id, setView(clip, Number(e.target.value) / 100));
              }}
            />
            <span aria-hidden="true">%</span>
          </div>
          <label className="vc-check">
            <input
              type="checkbox"
              checked={!!cam}
              onChange={(e) => ops.patch(clip.id, setFacecamOn(clip, e.target.checked))}
            />
            <span>
              <b>Facecam pequena</b> <span className="vp-mute vc-small">uma janela num canto, por cima do vídeo</span>
            </span>
          </label>
          {cam && (
            <div className="vce-camopts">
              <fieldset className="vce-seg" aria-label="Canto da facecam">
                <legend className="vc-small vp-mute">Canto</legend>
                {CORNERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={(cam.corner ?? "tr") === c.id}
                    onClick={() => change({ corner: c.id })}
                  >
                    {c.label}
                  </button>
                ))}
              </fieldset>
              <fieldset className="vce-seg" aria-label="Forma da facecam">
                <legend className="vc-small vp-mute">Forma</legend>
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={(cam.shape ?? "rounded") === s.id}
                    onClick={() => change({ shape: s.id })}
                  >
                    <i className={s.icon} aria-hidden="true" /> {s.label}
                  </button>
                ))}
              </fieldset>
              <label className="vc-small">
                Tamanho{" "}
                <input
                  type="range"
                  min={MIN_SIZE * 100}
                  max={MAX_SIZE * 100}
                  value={Math.round((cam.size ?? DEFAULT_FACECAM.size ?? 0.28) * 100)}
                  onChange={(e) => change({ size: Number(e.target.value) / 100 })}
                />{" "}
                <span className="vp-mute">{Math.round((cam.size ?? 0.28) * 100)}% da largura (máx. 40%)</span>
              </label>
              <label className="vc-small">
                Borda{" "}
                <input
                  type="range"
                  min={0}
                  max={MAX_BORDER}
                  value={cam.borderWidth ?? 3}
                  onChange={(e) => change({ borderWidth: Number(e.target.value) })}
                />{" "}
                <span className="vp-mute">{cam.borderWidth ?? 3} px (0 = sem borda)</span>
              </label>
              <label className="vc-small">
                Cor da borda{" "}
                <input
                  type="color"
                  value={cam.borderColor ?? "#ffffff"}
                  aria-label="Cor da borda"
                  onChange={(e) => change({ borderColor: e.target.value })}
                />
              </label>
            </div>
          )}
          <p className="vp-mute vc-small">
            <i className="fa-solid fa-circle-info" aria-hidden="true" /> O retângulo da facecam começa no meio da tela,
            à direita. Arraste sobre a sua facecam no vídeo e puxe a alça para ajustar. Com faixas, a janelinha cai na
            faixa de cima quando couber.
          </p>
        </div>
        <ReelsPreview clip={clip} timeMs={timeMs} video={video} />
      </div>
    </section>
  );
}
