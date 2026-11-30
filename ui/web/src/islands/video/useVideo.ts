// State of the video panel: project, videos, the state of the chosen one and the running job.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createVideoApi, type Job, type VideoState } from "../../features/video/api.ts";
import { interruptedSummary } from "../../features/video/model.ts";

const POLL_MS = 1000;
const HASH_POLL_MS = 3000;

function projectFromUrl(): string {
  const p = new URLSearchParams(window.location.search).get("p") ?? "";
  return p && p !== "_pessoal" ? p : "";
}

export function useVideo() {
  const [project, setProject] = useState(projectFromUrl());
  const [videos, setVideos] = useState<string[]>([]);
  const [videoId, setVideoId] = useState("");
  const [state, setState] = useState<VideoState | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [jobKind, setJobKind] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const api = useMemo(() => createVideoApi(project || "-"), [project]);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (project) return;
    fetch("/api/state")
      .then((r) => r.json())
      .then((s: { active?: string }) => alive.current && setProject(s.active ?? ""))
      .catch(() => setError("Não foi possível descobrir o projeto."));
  }, [project]);

  const fail = useCallback((e: unknown) => setError(e instanceof Error ? e.message : "Algo deu errado."), []);

  const refreshList = useCallback(async () => {
    if (!project) return;
    try {
      const list = await api.list();
      setVideos(list);
      setVideoId((current) => current || list[0] || "");
    } catch (e) {
      fail(e);
    }
  }, [api, project, fail]);

  const refreshState = useCallback(async () => {
    if (!project || !videoId) {
      setState(null);
      return;
    }
    try {
      const next = await api.state(videoId);
      setState(next);
      // After a reload the last job may still be running (resume polling) or interrupted (show the notice).
      const last = next.lastJob;
      if (last && ["queued", "running", "interrupted"].includes(last.status) && alive.current) {
        setJobKind(last.kind ?? "");
        setJob((current) => current ?? last);
      }
    } catch (e) {
      fail(e);
    }
  }, [api, project, videoId, fail]);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);
  useEffect(() => {
    setJob(null);
    setNotice("");
    void refreshState();
  }, [refreshState]);

  // Polls the running job; when it ends the files changed, so the state is read again.
  useEffect(() => {
    if (!job || !["queued", "running"].includes(job.status)) return;
    const timer = window.setInterval(async () => {
      try {
        const next = await api.job(job.id);
        if (!alive.current) return;
        setJob(next);
        if (!["queued", "running"].includes(next.status)) await refreshState();
      } catch (e) {
        fail(e);
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [api, job, refreshState, fail]);

  const run = useCallback(
    async (kind: string, start: () => Promise<Job>) => {
      setError("");
      setNotice("");
      try {
        setJobKind(kind);
        setJob(await start());
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );

  const retry = useCallback(
    async (id: string, kind: string) => {
      setError("");
      try {
        const kept = interruptedSummary({ kind }, state?.transcriptResume ?? null).windows?.kept ?? 0;
        setJobKind(kind);
        setJob(await api.retry(id));
        setNotice(kept > 0 ? `As ${kept} janelas anteriores foram reaproveitadas.` : "");
      } catch (e) {
        fail(e);
      }
    },
    [api, state, fail],
  );

  const discard = useCallback(
    async (id: string) => {
      setError("");
      try {
        await api.cancel(id);
        setNotice(
          jobKind === "transcribe"
            ? "Trabalho descartado. As janelas já transcritas continuam guardadas para a próxima transcrição."
            : "Trabalho descartado.",
        );
        setJob(null);
        await refreshState();
      } catch (e) {
        fail(e);
      }
    },
    [api, jobKind, refreshState, fail],
  );

  // The hash of an imported recording runs after the job: read the state until sha256 shows up (EP-28.08).
  const hashPending = !!state?.origin && state.origin.sha256 === null;
  useEffect(() => {
    if (!hashPending || !videoId) return;
    let stopped = false;
    const timer = window.setInterval(() => {
      api
        .state(videoId)
        .then((next) => !stopped && setState(next))
        .catch(() => undefined);
    }, HASH_POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [api, videoId, hashPending]);

  /** Follows a job started elsewhere (the import card) like the ones started by `run`. */
  const adoptJob = useCallback((kind: string, next: Job) => {
    setError("");
    setNotice("");
    setJobKind(kind);
    setJob(next);
  }, []);

  const createVideo = useCallback((id: string) => {
    setVideos((v) => (v.includes(id) ? v : [...v, id].sort()));
    setVideoId(id);
  }, []);

  return {
    project,
    videos,
    videoId,
    setVideoId,
    state,
    job,
    jobKind,
    error,
    setError,
    notice,
    api,
    run,
    retry,
    discard,
    adoptJob,
    refreshState,
    createVideo,
    fail,
    clearJob: () => setJob(null),
  };
}
export type VideoModel = ReturnType<typeof useVideo>;
