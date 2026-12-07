// The "Recortes" step (EP-28.04): mark stretches of a long recording by hand, with destination and title.
import { useCallback, useEffect, useMemo, useState } from "react";
import { clipWarnings } from "../../features/video/clips-model.ts";
import { LOCKED_BATCH, LOCKED_SUGGEST } from "../../features/video/partial-model.ts";
import { BatchCard } from "./BatchCard.tsx";
import { ClipsFooter } from "./ClipsFooter.tsx";
import { ClipsList } from "./ClipsList.tsx";
import { ClipsPlayer } from "./ClipsPlayer.tsx";
import { ClipsTimeline } from "./ClipsTimeline.tsx";
import { ClipsTranscript } from "./ClipsTranscript.tsx";
import { SuggestDialog } from "./SuggestDialog.tsx";
import { SuggestPanel } from "./SuggestPanel.tsx";
import { useBatch } from "./useBatch.ts";
import { useClipKeys } from "./useClipKeys.ts";
import { type Tone, useClipOps } from "./useClipOps.ts";
import { useClips } from "./useClips.ts";
import { usePlayer } from "./usePlayer.ts";
import { useSuggest } from "./useSuggest.ts";
import type { TranscriptText } from "./useTranscriptText.ts";
import type { VideoModel } from "./useVideo.ts";
import { useZoom } from "./useZoom.ts";
import "./clips.css";
import "./clips-list.css";
import "./clips-narrow.css";
import "./clip-editor.css";
import "./suggest.css";
import "./partial.css";

export function ClipsStep({
  m,
  text,
  onCount,
}: {
  m: VideoModel;
  text: TranscriptText;
  /** Tells how many clips the list has (the status above shows it when the transcription ends). */
  onCount?: (n: number) => void;
}) {
  const data = useClips(m, text);
  // Generating and suggesting wait for the final transcription (EP-28.11).
  const partial = data.limitMs !== null || !m.state?.transcribed;
  useEffect(() => onCount?.(data.items.length), [data.items.length, onCount]);
  const batch = useBatch(m);
  const [showBatch, setShowBatch] = useState<boolean | null>(null);
  const [focusBatch, setFocusBatch] = useState(false);
  // The list is locked (not shown) while a batch runs; afterwards the person reads the result or goes back to edit.
  const batchOpen = !partial && (batch.active || (showBatch ?? (batch.loaded && !!batch.batch)));
  const [live, setLive] = useState<{ text: string; tone: Tone }>({ text: "", tone: "" });
  const [tab, setTab] = useState<"text" | "list">("text");
  const say = (text: string, tone: Tone = "") => setLive({ text, tone });
  const player = usePlayer(() => say("Fim do trecho da pré-visualização."));
  const source = m.state?.sources[0] ?? "";
  const totalMs = data.overview?.durationMs || m.state?.cuts?.sourceDurationMs || player.durationMs;
  const suggest = useSuggest(m, data, say);
  const zoom = useZoom(player.timeMs, totalMs);
  const ops = useClipOps({ data, player, totalMs, say, centerOn: zoom.centerOn });
  const warned = useMemo(
    () =>
      new Set(
        data.items
          .filter((c) => clipWarnings(c, c.target, data.items).some((w) => w.code !== "overlap"))
          .map((c) => c.id),
      ),
    [data.items],
  );
  const stopMain = useCallback(() => player.stopPreview(), [player.stopPreview]);
  const stopPreview = () => {
    player.stopPreview();
    say("Pré-visualização encerrada.");
  };
  const none = () => undefined;
  useClipKeys({
    markIn: batchOpen ? none : ops.markIn,
    markOut: batchOpen ? none : ops.markOut,
    toggle: batchOpen ? none : player.toggle,
    seekBy: batchOpen ? none : (d) => player.seek(Math.min(totalMs || Number.POSITIVE_INFINITY, player.timeMs + d)),
    zoom: batchOpen ? none : (d) => say(d > 0 ? zoom.zoomIn() : zoom.zoomOut()),
  });
  const editor = useMemo(
    () => ({
      src: m.api.sourceUrl(m.videoId, source.replace("bruto/", "")),
      words: data.words,
      overview: data.overview,
      totalMs,
      onOpen: stopMain,
    }),
    [m.api, m.videoId, source, data.words, data.overview, totalMs, stopMain],
  );
  const approveList = async () => {
    const rev = await data.settle();
    if (rev === null) {
      batch.showRefusal("Não foi possível salvar a lista antes de gerar. Veja o aviso no rodapé e tente de novo.");
      return false;
    }
    const started = await batch.start(rev);
    if (started) {
      setShowBatch(true);
      setFocusBatch(true);
    }
    return started;
  };
  const batchIds = new Set(batch.batch?.items.map((i) => i.clipId));
  const batchMs = data.items.filter((c) => batchIds.has(c.id)).reduce((sum, c) => sum + c.endMs - c.startMs, 0);

  if (data.load === "loading")
    return (
      <p className="vp-mute" role="status">
        Carregando os recortes…
      </p>
    );
  if (data.load === "error")
    return (
      <section className="vp-card">
        <p className="vp-bad">Não foi possível carregar a lista de recortes.</p>
        <button type="button" onClick={() => window.location.reload()}>
          <i className="fa-solid fa-rotate-right" aria-hidden="true" /> Tentar de novo
        </button>
      </section>
    );
  if (batchOpen)
    return (
      <div className="vc">
        <BatchCard m={m} data={batch} totalMs={batchMs} focusHeading={focusBatch} onBack={() => setShowBatch(false)} />
      </div>
    );
  return (
    <div className="vc" data-tab={tab}>
      <div className="vc-grid">
        <section aria-labelledby="vc-player-title">
          <h2 id="vc-player-title" className="vp-mute">
            Player e linha do tempo
          </h2>
          <ClipsPlayer
            player={player}
            src={m.api.sourceUrl(m.videoId, source.replace("bruto/", ""))}
            items={data.items}
            totalMs={totalMs}
            marginMs={ops.marginMs}
            onMargin={ops.setMarginMs}
            onMarkIn={ops.markIn}
            onMarkOut={ops.markOut}
            onStopPreview={stopPreview}
            live={live}
          />
          <ClipsTimeline
            data={data}
            zoom={zoom}
            totalMs={totalMs}
            timeMs={player.timeMs}
            mark={ops.mark}
            warned={warned}
            onSeek={player.seek}
            say={say}
            suggest={suggest}
          />
        </section>
        <section className="vp-card vc-trcard" id="vc-tr" aria-labelledby="vc-tr-title">
          <h2 id="vc-tr-title">
            <i className="fa-solid fa-closed-captioning" aria-hidden="true" /> Transcrição
          </h2>
          <p className="vp-mute vc-small">
            Arraste sobre as palavras, ou clique numa e use <kbd>Shift</kbd>+clique em outra, para criar um recorte.
          </p>
          <ClipsTranscript
            data={data}
            timeMs={player.timeMs}
            mark={ops.mark}
            onSeek={player.seek}
            onCreate={ops.fromWords}
          />
        </section>
      </div>
      <fieldset className="vc-tabs" aria-label="Painel visível">
        <button type="button" aria-pressed={tab === "text"} onClick={() => setTab("text")}>
          Transcrição
        </button>
        <button type="button" aria-pressed={tab === "list"} onClick={() => setTab("list")}>
          Recortes ({data.items.filter((c) => c.state === "accepted").length})
        </button>
      </fieldset>
      <div className="vc-listwrap">
        <ClipsList
          data={data}
          ops={ops}
          previewId={player.preview?.id ?? null}
          top={<SuggestPanel s={suggest} locked={partial ? LOCKED_SUGGEST : ""} />}
          editor={editor}
        />
      </div>
      <SuggestDialog
        open={suggest.open}
        onClose={() => suggest.setOpen(false)}
        engines={suggest.engines}
        failed={suggest.enginesFailed}
        games={suggest.games}
        gamesFailed={suggest.gamesFailed}
        source={source}
        durationMs={totalMs}
        rerun={data.items.some((c) => c.origin === "suggested")}
        busy={suggest.busy}
        onRun={(request, name) => void suggest.run(request, name)}
      />
      <ClipsFooter
        items={data.items}
        save={data.save}
        saveMessage={data.saveMessage}
        source={source}
        onRetry={() => void data.saveNow()}
        onConfirm={approveList}
        refusal={batch.refusal}
        busy={batch.busy}
        onOpen={batch.clearRefusal}
        locked={partial ? LOCKED_BATCH : ""}
      />
    </div>
  );
}
