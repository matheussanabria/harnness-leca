// Words and overview of a recording, final or still growing (EP-28.11). While the transcription runs the overview is
// read at intervals and the words only when the limit moved.
import { useEffect, useState } from "react";
import { VideoApiError } from "../../features/video/api.ts";
import type { Word } from "../../features/video/clips-model.ts";
import type { Overview } from "../../features/video/clips-view.ts";
import type { VideoModel } from "./useVideo.ts";

const POLL_MS = 5000;
const OVERVIEW_ISSUES: Record<string, string> = {
  no_transcription: "A visão geral precisa da transcrição.",
  no_audio: "A visão geral precisa do áudio extraído; a linha do tempo fica sem os gráficos.",
};

interface Text {
  videoId: string;
  words: Word[];
  /** True once a transcription, final or partial, was read. */
  available: boolean;
  /** How far the text goes while it is unfinished; null when complete (or not read yet). */
  limitMs: number | null;
}

const empty = (videoId: string): Text => ({ videoId, words: [], available: false, limitMs: null });

export function useTranscriptText(m: VideoModel, enabled: boolean) {
  const { api, videoId, fail } = m;
  const running = m.jobKind === "transcribe" && (m.job?.status === "queued" || m.job?.status === "running");
  const transcribed = !!m.state?.transcribed;
  const [text, setText] = useState<Text>(empty(videoId));
  const [overview, setOverview] = useState<{ videoId: string; data: Overview | null; issue: string }>({
    videoId,
    data: null,
    issue: "",
  });
  // `running` and `transcribed` restart the loop: the end of the job reads the final text at once.
  useEffect(() => {
    if (!enabled || !videoId) return;
    let alive = true;
    let timer: number | undefined;
    // The limit the words on screen were read at; every restart reads them again (they may have been corrected).
    let read = "";
    const tick = async () => {
      let seen: string | null = null;
      try {
        const next = await api.overview(videoId);
        if (!alive) return;
        seen = `${videoId}:${next.partial ? next.transcribedUntilMs : "final"}`;
        setOverview({ videoId, data: next, issue: "" });
      } catch (e) {
        if (!alive) return;
        const code = e instanceof VideoApiError ? e.code : "";
        const issue = OVERVIEW_ISSUES[code] ?? "Não foi possível ler a visão geral.";
        setOverview((o) => ({ videoId, data: o.videoId === videoId ? o.data : null, issue }));
      }
      if (seen === null || seen !== read) {
        try {
          const r = await api.words(videoId);
          if (!alive) return;
          read = `${videoId}:${r.partial ? r.transcribedUntilMs : "final"}`;
          setText({
            videoId,
            words: r.words,
            available: true,
            limitMs: r.partial ? (r.transcribedUntilMs ?? 0) : null,
          });
        } catch (e) {
          // Before the first window there is no text yet: that is the expected wait, not a failure.
          if (alive && !(e instanceof VideoApiError && e.code === "no_transcription")) fail(e);
        }
      }
      if (alive && running) timer = window.setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [api, videoId, enabled, running, transcribed, fail]);

  const mine = text.videoId === videoId ? text : empty(videoId);
  const seen = overview.videoId === videoId ? overview : { data: null, issue: "" };
  return {
    words: mine.words,
    available: mine.available,
    limitMs: mine.limitMs,
    overview: seen.data,
    overviewIssue: seen.issue,
    running,
  };
}
export type TranscriptText = ReturnType<typeof useTranscriptText>;
