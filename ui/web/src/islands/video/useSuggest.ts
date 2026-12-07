// Data and actions of the clip suggestions (EP-28.03): reaction markers, the engines, the job and its outcome.
import { useCallback, useEffect, useRef, useState } from "react";
import { VideoApiError } from "../../features/video/api.ts";
import {
  doneText,
  type EngineInfo,
  type GameInfo,
  type Issue,
  issueFor,
  type ReactionMarker,
  resultCounts,
  type SuggestRequest,
} from "../../features/video/suggest-model.ts";
import type { Say } from "./useClipOps.ts";
import type { ClipsData } from "./useClips.ts";
import type { VideoModel } from "./useVideo.ts";

const DEFAULT_LABEL = "O motor escolhido";

export function useSuggest(m: VideoModel, data: ClipsData, say: Say) {
  const { api, videoId } = m;
  const [reactions, setReactions] = useState<ReactionMarker[]>([]);
  const [reactionsNote, setReactionsNote] = useState("");
  const [show, setShow] = useState(true);
  const [engines, setEngines] = useState<EngineInfo[] | null>(null);
  const [enginesFailed, setEnginesFailed] = useState(false);
  const [games, setGames] = useState<GameInfo[] | null>(null);
  const [gamesFailed, setGamesFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const label = useRef(DEFAULT_LABEL);
  const handled = useRef("");
  const latest = useRef({ data, say });
  latest.current = { data, say };

  useEffect(() => {
    let alive = true;
    setReactions([]);
    setReactionsNote("");
    api
      .reactions(videoId)
      .then((list) => alive && setReactions(list))
      .catch(() => alive && setReactionsNote("As reações não puderam ser lidas (elas precisam do áudio extraído)."));
    return () => {
      alive = false;
    };
  }, [api, videoId]);

  const openDialog = useCallback(() => {
    setOpen(true);
    setEnginesFailed(false);
    api
      .suggestEngines()
      .then(setEngines)
      .catch(() => setEnginesFailed(true));
    setGamesFailed(false);
    api
      .suggestGames()
      .then(setGames)
      .catch(() => setGamesFailed(true));
  }, [api]);

  const job = m.jobKind === "suggest" ? m.job : null;
  const running = !!job && (job.status === "queued" || job.status === "running");

  // When the job ends the list is read again: the suggestions arrive as pending items.
  useEffect(() => {
    if (!job || running || handled.current === job.id) return;
    handled.current = job.id;
    const { data: clips, say: tell } = latest.current;
    if (job.status === "cancelled")
      return tell("Análise cancelada. Nada foi adicionado; o que você já tinha segue igual.", "warn");
    if (job.status !== "done") {
      setIssue(
        issueFor(job.status === "interrupted" ? "interrupted" : (job.code ?? ""), job.error ?? "", label.current),
      );
      return tell("A análise não terminou. Nada foi adicionado.", "bad");
    }
    void clips.reload().then((items) => {
      if (!items) return tell("A análise terminou, mas a lista não pôde ser recarregada. Recarregue a página.", "bad");
      const pending = items.filter((c) => c.origin === "suggested" && c.state === "pending").length;
      tell(doneText(pending, resultCounts(job.result)), "ok");
      window.setTimeout(() => document.getElementById("vc-list-title")?.focus(), 0);
    });
  }, [job, running]);

  const run = useCallback(
    async (request: SuggestRequest, name: string) => {
      setBusy(true);
      setIssue(null);
      label.current = name;
      try {
        m.adoptJob("suggest", await api.suggest(videoId, request));
        say(`Análise iniciada com ${name}. Você pode continuar marcando recortes enquanto isso.`);
      } catch (e) {
        const code = e instanceof VideoApiError ? e.code : "";
        const reason = engines?.find((x) => x.id === request.engine)?.reason;
        setIssue(issueFor(code, e instanceof Error ? e.message : "", name, reason));
        say("A análise não começou. Nada foi enviado.", "bad");
      } finally {
        setBusy(false);
        setOpen(false);
      }
    },
    [api, videoId, engines, m.adoptJob, say],
  );

  const cancel = useCallback(() => {
    if (job) api.cancel(job.id).catch(m.fail);
  }, [api, job, m.fail]);

  return {
    reactions,
    reactionsNote,
    show,
    setShow,
    engines,
    enginesFailed,
    games,
    gamesFailed,
    open,
    setOpen,
    openDialog,
    busy,
    running,
    job,
    issue,
    dismiss: () => setIssue(null),
    run,
    cancel,
  };
}
export type SuggestData = ReturnType<typeof useSuggest>;
