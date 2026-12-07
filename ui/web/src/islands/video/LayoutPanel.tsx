// "Layout do vertical" of the editor (EP-37.06): Quadro or Jogo inteiro, and the small facecam window with its corner,
// size, shape and border. Only for the vertical view.
import type { Clip } from "../../features/video/clips-model.ts";
import {
  CORNERS,
  DEFAULT_FACECAM,
  facecamOf,
  type Layout,
  layoutOf,
  MAX_BORDER,
  MAX_SIZE,
  MIN_SIZE,
  patchFacecam,
  SHAPES,
  setFacecamOn,
  setLayout,
} from "../../features/video/layout.ts";
import { LayoutPreview } from "./LayoutPreview.tsx";
import type { ClipOps } from "./useClipOps.ts";

const LAYOUTS: { id: Layout; label: string; text: string }[] = [
  { id: "frame", label: "Quadro", text: "Recorta um pedaço da imagem. É o de hoje." },
  { id: "fit", label: "Jogo inteiro", text: "A imagem toda na largura, com faixas em cima e embaixo." },
];

export function LayoutPanel({ clip, ops }: { clip: Clip; ops: ClipOps }) {
  const layout = layoutOf(clip);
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
                  aria-pressed={layout === l.id}
                  onClick={() => ops.patch(clip.id, setLayout(clip, l.id))}
                >
                  <b>{l.label}</b>
                  <span className="vp-mute vc-small">{l.text}</span>
                </button>
              </li>
            ))}
          </ul>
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
            à direita. Arraste sobre a sua facecam no vídeo e puxe a alça para ajustar. No "Jogo inteiro" a janelinha
            cai na faixa de cima e não cobre o jogo.
          </p>
        </div>
        <LayoutPreview layout={layout} cam={cam} />
      </div>
    </section>
  );
}
