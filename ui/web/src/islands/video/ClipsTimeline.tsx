// Timeline of the "Recortes" step: overview of the whole recording and a zoom strip around the playhead.
import { stamp } from "../../features/video/clips-model.ts";
import { ReactionControls } from "./ReactionControls.tsx";
import { TimelineStrip } from "./TimelineStrip.tsx";
import type { Say } from "./useClipOps.ts";
import type { ClipsData } from "./useClips.ts";
import type { SuggestData } from "./useSuggest.ts";
import type { useZoom } from "./useZoom.ts";

interface Props {
  data: ClipsData;
  zoom: ReturnType<typeof useZoom>;
  totalMs: number;
  timeMs: number;
  mark: number | null;
  warned: ReadonlySet<string>;
  onSeek: (ms: number) => void;
  say: Say;
  suggest: SuggestData;
}

const hms = (ms: number) => stamp(ms).slice(0, -2);
const ticks = (startMs: number, endMs: number) => [0, 0.25, 0.5, 0.75, 1].map((f) => startMs + f * (endMs - startMs));

export function ClipsTimeline({ data, zoom, totalMs, timeMs, mark, warned, onSeek, say, suggest }: Props) {
  const { overview, items, overviewIssue } = data;
  const { win, level } = zoom;
  const reactions = suggest.show ? suggest.reactions : [];
  const { limitMs } = data;
  const common = { overview, items, warned, mark, timeMs, onSeek, reactions, limitMs };
  // Silence is only known where there is text already.
  const heard =
    overview && limitMs !== null ? overview.speech.slice(0, Math.floor(limitMs / overview.bucketMs)) : overview?.speech;
  const silent = heard ? heard.filter((s) => s === 0).length : 0;
  const quietMin = overview ? Math.round((silent * overview.bucketMs) / 60_000) : 0;
  return (
    <div>
      <TimelineStrip
        {...common}
        startMs={0}
        endMs={totalMs}
        bars={240}
        box={win}
        label="Linha do tempo da fonte"
        slider={{ max: totalMs }}
      />
      <div className="vc-ticks" aria-hidden="true">
        {ticks(0, totalMs).map((t, i) => (
          <span key={i}>{hms(t)}</span>
        ))}
      </div>
      <fieldset className="vc-zoomctl" aria-label="Zoom da linha do tempo">
        <button type="button" aria-label="Afastar (tecla menos)" onClick={() => say(zoom.zoomOut(), "")}>
          <i className="fa-solid fa-magnifying-glass-minus" aria-hidden="true" /> Afastar
        </button>
        <button type="button" aria-label="Aproximar (tecla mais)" onClick={() => say(zoom.zoomIn(), "")}>
          <i className="fa-solid fa-magnifying-glass-plus" aria-hidden="true" /> Aproximar
        </button>
        <span className="vc-zoomlabel">
          Janela: {level.label} · {hms(win.startMs)} a {hms(win.endMs)}
        </span>
      </fieldset>
      <TimelineStrip
        {...common}
        startMs={win.startMs}
        endMs={win.endMs}
        bars={Math.min(80, Math.max(1, Math.ceil((win.endMs - win.startMs) / (overview?.bucketMs ?? 5000))))}
        label="Linha do tempo ampliada ao redor do ponto de reprodução"
        drag
      />
      <div className="vc-ticks" aria-hidden="true">
        {ticks(win.startMs, win.endMs).map((t, i) => (
          <span key={i}>{hms(t)}</span>
        ))}
      </div>
      <p className="vc-legend">
        <i className="fa-solid fa-square vc-accent" aria-hidden="true" /> densidade de fala (acima){" "}
        <i className="fa-solid fa-square vc-mute" aria-hidden="true" /> volume (abaixo) · bloco cinza = sem fala
        {limitMs !== null ? " · listrado = ainda não transcrito" : ""}.{" "}
        {overviewIssue || (overview ? `${quietMin} min sem fala no total.` : "Carregando a visão geral…")}
      </p>
      <ReactionControls
        reactions={suggest.reactions}
        note={suggest.reactionsNote}
        show={suggest.show}
        onShow={suggest.setShow}
        timeMs={timeMs}
        onSeek={onSeek}
        say={say}
      />
    </div>
  );
}
