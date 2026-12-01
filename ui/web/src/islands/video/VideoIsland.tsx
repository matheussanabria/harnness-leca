// The video editor screen (EP-27.11): send a recording, transcribe, cut and caption, render, check and approve.
import { useEffect, useState } from "react";
import { cleanVideoId, defaultEditView, STEP_LABELS, stageIndex } from "../../features/video/model.ts";
import { offersEarlyMarking, percentReady } from "../../features/video/partial-model.ts";
import type { IslandProps } from "../../shared/island";
import { ClipsStep } from "./ClipsStep.tsx";
import { EarlyMarkCard } from "./EarlyMarkCard.tsx";
import { EditStep } from "./EditStep.tsx";
import { ImportResult } from "./ImportResult.tsx";
import { JobPanel } from "./JobPanel.tsx";
import { PartialStatus } from "./PartialStatus.tsx";
import { ReviewStep } from "./ReviewStep.tsx";
import { type EditView, StepSwitch } from "./StepSwitch.tsx";
import { UploadStep } from "./UploadStep.tsx";
import { useTranscriptText } from "./useTranscriptText.ts";
import { useVideo } from "./useVideo.ts";
import "./video.css";

export function VideoIsland(_props: IslandProps) {
  const m = useVideo();
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [resultSeen, setResultSeen] = useState(false);
  const [view, setView] = useState<EditView>("edit");
  const [decided, setDecided] = useState(false);
  const { state } = m;
  const busy = m.job?.status === "queued" || m.job?.status === "running";
  const rendering = busy && m.jobKind === "render";
  // Set when the person starts marking during the transcription; it keeps the same screen mounted when the job ends.
  const [marking, setMarking] = useState(false);
  const [clipCount, setClipCount] = useState<number | null>(null);
  const clipsView = (marking || view === "clips") && !rendering;
  const early = marking && state?.step === "transcribe";
  const showClips = early || (state?.step === "edit" && clipsView);
  const text = useTranscriptText(m, state?.step === "transcribe" || showClips);
  const stage = early ? 2 : stageIndex(state?.step ?? "upload", rendering, clipsView);
  const source = state?.sources[0] ?? "";

  // The import result card is per video: a new video shows its own again.
  useEffect(() => {
    setResultSeen(false);
    setView("edit");
    setDecided(false);
    setMarking(false);
    setClipCount(null);
  }, [m.videoId]);
  // The default view is decided once per video, when its transcribed state first loads; later it is the person's choice.
  useEffect(() => {
    if (decided || !state?.transcribed) return;
    setDecided(true);
    setView(defaultEditView(state));
  }, [decided, state]);
  const goTranscribe = () => {
    setResultSeen(true);
    window.setTimeout(() => document.getElementById("vp-transcribe-go")?.focus(), 0);
  };

  const create = () => {
    const id = cleanVideoId(draft);
    if (!id) return m.setError("Use letras e números no nome do vídeo.");
    m.createVideo(id);
    setCreating(false);
    setDraft("");
  };

  return (
    <div className="vp">
      <header className="vp-top">
        <div>
          <h1>Editor de vídeo</h1>
          <span className="vp-mute">{m.project ? `Projeto ${m.project}` : "Escolha um projeto"}</span>
        </div>
        <div className="vp-row">
          {m.videos.length > 0 && (
            <label className="vp-mute">
              Vídeo{" "}
              <select value={m.videoId} onChange={(e) => m.setVideoId(e.target.value)}>
                {m.videos.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {creating ? (
            <form
              className="vp-row"
              onSubmit={(e) => {
                e.preventDefault();
                create();
              }}
            >
              <input
                aria-label="Nome do novo vídeo"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="reel-01"
              />
              <button type="submit" className="vp-primary">
                Criar
              </button>
              <button type="button" onClick={() => setCreating(false)}>
                Cancelar
              </button>
            </form>
          ) : (
            <button type="button" onClick={() => setCreating(true)}>
              <i className="fa-solid fa-plus" aria-hidden="true" /> Novo vídeo
            </button>
          )}
        </div>
      </header>
      {m.error && (
        <p className="vp-bad" role="alert">
          {m.error}
        </p>
      )}
      {m.notice && (
        <p className="vp-mute" role="status">
          {m.notice}
        </p>
      )}
      <ol className="vp-steps">
        {STEP_LABELS.map((label, i) => (
          <li
            key={label}
            className={i < stage ? "done" : i === stage ? "now" : ""}
            aria-current={i === stage ? "step" : undefined}
          >
            {i + 1}. {label}
            {early && i === 1 && (
              <span className="vp-mute">
                {" "}
                {percentReady(text.limitMs, text.overview?.durationMs ?? state?.sourceDurationMs ?? 0)}%
              </span>
            )}
            {early && i === 3 && (
              <>
                {" "}
                <i className="fa-solid fa-lock" role="img" aria-label="Liberada no fim da transcrição" />
              </>
            )}
          </li>
        ))}
      </ol>
      {!m.videoId && <p className="vp-mute">Crie um vídeo para começar.</p>}
      {m.videoId && state?.step === "upload" && <UploadStep m={m} />}
      {marking && showClips && <PartialStatus m={m} text={text} clips={clipCount} />}
      {state?.step === "transcribe" && !marking && (
        <>
          <JobPanel m={m} title="Transcrevendo" />
          {offersEarlyMarking(state, text.running, text.limitMs) && (
            <EarlyMarkCard limitMs={text.limitMs} onOpen={() => setMarking(true)} />
          )}
          {!resultSeen && !busy && <ImportResult m={m} onGo={goTranscribe} />}
          {!busy && (
            <section className="vp-card">
              <h2>{source}</h2>
              <p className="vp-mute">A transcrição roda neste computador, sem enviar o áudio.</p>
              <button
                type="button"
                id="vp-transcribe-go"
                className="vp-primary"
                onClick={() =>
                  void m.run("transcribe", () => m.api.startJob(m.videoId, { kind: "transcribe", source }))
                }
              >
                Transcrever
              </button>
            </section>
          )}
        </>
      )}
      {state?.step === "edit" && !rendering && (
        <StepSwitch
          view={clipsView ? "clips" : view}
          onChange={(next) => {
            setMarking(false);
            setView(next);
          }}
        />
      )}
      {showClips && <ClipsStep m={m} text={text} onCount={setClipCount} />}
      {state && (state.step === "edit" || rendering) && !clipsView && (
        <EditStep m={m} onClips={() => setView("clips")} />
      )}
      {state && ["review", "done"].includes(state.step) && !busy && <ReviewStep m={m} />}
    </div>
  );
}
