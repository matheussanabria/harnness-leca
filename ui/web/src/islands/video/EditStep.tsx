import { useEffect, useState } from "react";
import { clock, isLongSource, renderPayload, TARGETS } from "../../features/video/model.ts";
import { JobPanel } from "./JobPanel.tsx";
import type { VideoModel } from "./useVideo.ts";

type Word = { text: string; startMs: number; endMs: number };
const STYLES = [
  ["yellow", "Amarelo"],
  ["box", "Caixa"],
  ["band", "Faixa"],
] as const;

function Words({ m }: { m: VideoModel }) {
  const [words, setWords] = useState<Word[]>([]);
  const [edited, setEdited] = useState<Record<number, string>>({});
  const [saved, setSaved] = useState("");
  const { api, videoId, fail } = m;
  useEffect(() => {
    api
      .words(videoId)
      .then((r) => setWords(r.words))
      .catch(fail);
  }, [api, videoId, fail]);
  const save = async () => {
    const changes = Object.entries(edited).map(([index, text]) => ({ index: Number(index), text }));
    try {
      await api.fixWords(videoId, changes);
      setWords((w) => w.map((x, i) => (edited[i] !== undefined ? { ...x, text: edited[i].trim() } : x)));
      setEdited({});
      setSaved(`${changes.length} palavra(s) corrigida(s). Renderize de novo para aplicar.`);
    } catch (e) {
      fail(e);
    }
  };
  return (
    <section className="vp-card">
      <h2>Texto transcrito</h2>
      <p className="vp-mute">
        A transcrição pode errar nomes e termos técnicos. Corrija a palavra no próprio texto; os tempos não mudam.
      </p>
      <div className="vp-words">
        {words.map((w, i) => (
          <input
            key={i}
            aria-label={`Palavra ${i + 1}, em ${clock(w.startMs)}`}
            value={edited[i] ?? w.text}
            size={Math.max(2, (edited[i] ?? w.text).length)}
            onChange={(e) => setEdited((x) => ({ ...x, [i]: e.target.value }))}
          />
        ))}
      </div>
      <button type="button" disabled={!Object.keys(edited).length} onClick={() => void save()}>
        Salvar correções
      </button>
      <span className="vp-mute" aria-live="polite">
        {" "}
        {saved}
      </span>
    </section>
  );
}

export function EditStep({ m, onClips }: { m: VideoModel; onClips?: () => void }) {
  const { state } = m;
  const [style, setStyle] = useState<string>("box");
  const [target, setTarget] = useState<string>("reels");
  const horizontal = TARGETS.find((t) => t.id === target)?.horizontal ?? false;
  const [auto, setAuto] = useState(true);
  const source = state?.sources[0] ?? "";
  const busy = m.job?.status === "queued" || m.job?.status === "running";
  const cuts = state?.cuts;
  const useCuts = auto && Boolean(cuts);
  return (
    <div className="vp-stack">
      {onClips && isLongSource(state) && (
        <section className="vp-card vp-paused" role="note">
          <p className="vp-warn">Gravação longa: para gerar vídeos curtos, use Recortes.</p>
          <button type="button" onClick={onClips}>
            <i className="fa-solid fa-scissors" aria-hidden="true" /> Ir para Recortes
          </button>
        </section>
      )}
      <JobPanel m={m} title={m.jobKind === "cuts" ? "Calculando cortes" : "Renderizando"} />
      <section className="vp-card">
        <h2>Cortes</h2>
        <p className="vp-mute">
          {cuts
            ? `De ${clock(cuts.sourceDurationMs)} para ${clock(cuts.outputMs)}: ${clock(cuts.removedMs)} de pausas saem do vídeo.`
            : "Ainda sem cortes: o vídeo sai inteiro."}
        </p>
        <div className="vp-row">
          <button
            type="button"
            disabled={busy}
            onClick={() => void m.run("cuts", () => m.api.startJob(m.videoId, { kind: "cuts", source }))}
          >
            {cuts ? "Recalcular cortes" : "Cortar pausas"}
          </button>
          {cuts && (
            <label>
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Usar os cortes
            </label>
          )}
        </div>
      </section>
      <section className="vp-card">
        <h2>Destino</h2>
        <label className="vp-row">
          <span className="vp-mute">Onde vai ser publicado</span>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            {TARGETS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {horizontal && (
          <p className="vp-mute">O vídeo sai em 1920x1080, sem legenda: a legenda horizontal ainda não existe.</p>
        )}
      </section>
      <section className="vp-card">
        <h2>Estilo da legenda</h2>
        <fieldset className="vp-styles">
          <legend className="vp-sr">Estilo da legenda</legend>
          {STYLES.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={style === id} onClick={() => setStyle(id)}>
              {name}
            </button>
          ))}
        </fieldset>
      </section>
      <Words m={m} />
      <button
        type="button"
        className="vp-primary"
        disabled={busy || !source}
        onClick={() =>
          void m.run("render", () => m.api.render(m.videoId, renderPayload(source, style, useCuts, target)))
        }
      >
        <i className="fa-solid fa-clapperboard" aria-hidden="true" /> Renderizar vídeo
      </button>
    </div>
  );
}
