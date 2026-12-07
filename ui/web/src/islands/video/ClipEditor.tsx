// Editor of an open clip card (EP-37.02 and EP-37.04): the video, its controls, the two strips and the transcript of the
// clip, so the person adjusts it without leaving the card. Only an open card renders this, so only it loads the video.
import { useEffect, useState } from "react";
import { halfWindow, panWindow, setEdge, windowOfClip } from "../../features/video/clip-editor.ts";
import type { Clip, Edge, Word } from "../../features/video/clips-model.ts";
import { stamp } from "../../features/video/clips-model.ts";
import type { Overview } from "../../features/video/clips-view.ts";
import { moveKey } from "../../features/video/crop-keys.ts";
import { viewOf } from "../../features/video/layout.ts";
import { TARGETS } from "../../features/video/model.ts";
import { CropFrame } from "./CropFrame.tsx";
import { CropKeysPanel } from "./CropKeysPanel.tsx";
import { DestinationPanel, type Kind } from "./DestinationPanel.tsx";
import { EditorText } from "./EditorText.tsx";
import { EditorZoomStrip } from "./EditorZoomStrip.tsx";
import { FacecamBox } from "./FacecamBox.tsx";
import { LayoutPanel } from "./LayoutPanel.tsx";
import { TimelineStrip } from "./TimelineStrip.tsx";
import type { ClipOps } from "./useClipOps.ts";
import { SPEEDS, useEditorPlayer } from "./useEditorPlayer.ts";

export interface EditorSource {
  src: string;
  words: Word[];
  overview: Overview | null;
  totalMs: number;
  /** Stops the main player when a card opens, so two videos never play together. */
  onOpen: () => void;
}

const isHorizontal = (id: string) => TARGETS.find((t) => t.id === id)?.horizontal ?? false;
const NONE: ReadonlySet<string> = new Set();
const hms = (ms: number) => stamp(ms).slice(0, -2);

export function ClipEditor({ clip, source, ops }: { clip: Clip; source: EditorSource; ops: ClipOps }) {
  const { src, words, overview, totalMs, onOpen } = source;
  const player = useEditorPlayer(clip);
  const [win, setWin] = useState(() => windowOfClip(clip, totalMs));
  const [onlyFrame, setOnlyFrame] = useState(false);
  const [textOpen, setTextOpen] = useState(true);
  const [kind, setKind] = useState<Kind>(() => (isHorizontal(clip.target) ? "h" : "v"));
  useEffect(() => {
    onOpen();
  }, []);

  const walk = (delta: number) => setWin((w) => panWindow(w, delta, totalMs));
  const onEdge = (edge: Edge, ms: number) => {
    const next = setEdge(clip, edge, ms, totalMs);
    ops.patch(clip.id, { startMs: next.startMs, endMs: next.endMs });
  };
  return (
    <section className="vce" aria-label="Editor do recorte">
      <DestinationPanel clip={clip} kind={kind} onKind={setKind} ops={ops} />
      <div className={`vce-top${textOpen ? "" : " vce-solo"}`}>
        <div>
          <div className="vc-player">
            <video {...player.bind} src={src} preload="metadata" aria-label="Vídeo do recorte" />
            {(kind === "h" || viewOf(clip) < 1) && (
              <CropFrame clip={clip} kind={kind} ops={ops} timeMs={player.timeMs} solid={onlyFrame && kind === "v"} />
            )}
            {kind === "v" && <FacecamBox clip={clip} ops={ops} />}
            <span className="vc-time" aria-hidden="true">
              {stamp(player.timeMs)} / {stamp(totalMs)}
            </span>
          </div>
          {player.failed && (
            <p className="vp-bad" role="alert">
              Não foi possível carregar ou tocar o vídeo. As faixas e a transcrição continuam funcionando.
            </p>
          )}
          <div className="vc-ctl vce-ctl">
            <button type="button" className="vp-primary" onClick={player.playClip}>
              <i className="fa-solid fa-play" aria-hidden="true" /> Tocar recorte
            </button>
            <button type="button" onClick={player.toggle}>
              <i className={`fa-solid ${player.playing ? "fa-pause" : "fa-play"}`} aria-hidden="true" />{" "}
              {player.playing ? "Pausar" : "Continuar"}
            </button>
            <button type="button" aria-label="Voltar 5 segundos" onClick={() => player.seek(player.timeMs - 5000)}>
              <i className="fa-solid fa-backward" aria-hidden="true" /> 5 s
            </button>
            <button type="button" aria-label="Avançar 5 segundos" onClick={() => player.seek(player.timeMs + 5000)}>
              5 s <i className="fa-solid fa-forward" aria-hidden="true" />
            </button>
            {kind === "v" && viewOf(clip) < 1 && (
              <label className="vc-check vce-only">
                <input type="checkbox" checked={onlyFrame} onChange={(e) => setOnlyFrame(e.target.checked)} />
                Ver só o enquadramento
              </label>
            )}
            <label className="vp-mute vce-speed">
              Velocidade{" "}
              <select value={player.speed} onChange={(e) => player.setSpeed(Number(e.target.value))}>
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {String(s).replace(".", ",")}x
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <EditorText
          clip={clip}
          words={words}
          timeMs={player.timeMs}
          onSeek={player.seek}
          open={textOpen}
          onToggle={() => setTextOpen((o) => !o)}
        />
      </div>
      <h3 className="vce-h">Faixa geral</h3>
      <TimelineStrip
        overview={overview}
        startMs={0}
        endMs={totalMs}
        bars={160}
        items={[clip]}
        warned={NONE}
        mark={null}
        timeMs={player.timeMs}
        onSeek={(ms) => setWin(windowOfClip({ ...clip, startMs: ms, endMs: ms }, totalMs))}
        box={win}
        dragWindow
        label="Faixa geral do vídeo: arraste o retângulo escuro ou clique para levar a janela de zoom até lá"
      />
      <fieldset className="vc-zoomctl vce-pan" aria-label="Andar a faixa ampliada">
        <button type="button" onClick={() => walk(-halfWindow(win))}>
          <i className="fa-solid fa-angles-left" aria-hidden="true" /> Voltar meia janela
        </button>
        <button type="button" onClick={() => walk(halfWindow(win))}>
          Avançar meia janela <i className="fa-solid fa-angles-right" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setWin(windowOfClip(clip, totalMs))}>
          <i className="fa-solid fa-crosshairs" aria-hidden="true" /> Centralizar no recorte
        </button>
        <span className="vc-zoomlabel">
          Janela: {hms(win.startMs)} a {hms(win.endMs)}
        </span>
      </fieldset>
      <EditorZoomStrip
        overview={overview}
        clip={clip}
        win={win}
        totalMs={totalMs}
        timeMs={player.timeMs}
        onWin={setWin}
        onEdge={onEdge}
        onRelease={(edge) => ops.snap(clip.id, edge)}
        onNudge={(edge, delta) => ops.move(clip.id, edge, delta)}
        onSeek={player.seek}
        onKeyMove={(from, to) => {
          const patch = moveKey(clip, from, to);
          if (patch) ops.patch(clip.id, patch);
          return !!patch;
        }}
      />
      <p className="vp-mute vc-small">
        Arraste a linha branca (ou clique no fundo) para levar o vídeo, uma linha laranja para mudar o ponto de
        enquadramento e uma alça verde para mudar o início ou o fim (ao soltar, encaixa na palavra). A roda do mouse e
        os botões andam a faixa. Com uma linha ou alça em foco, as setas movem 1 s e Shift+seta 10 s.
      </p>

      {kind === "v" && viewOf(clip) < 1 && <CropKeysPanel clip={clip} timeMs={player.timeMs} ops={ops} />}
      {kind === "v" && viewOf(clip) >= 1 && (
        <p className="vp-mute vc-small" role="note">
          <i className="fa-solid fa-lock" aria-hidden="true" /> Enquadramento no tempo: desligado com 100% da largura,
          porque a imagem aparece inteira e não há o que mover.
        </p>
      )}
      {kind === "v" && <LayoutPanel clip={clip} ops={ops} timeMs={player.timeMs} video={player.bind.ref} />}
    </section>
  );
}
