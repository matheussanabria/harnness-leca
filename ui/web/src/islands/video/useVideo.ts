// State of the video panel: project, videos, the state of the chosen one and the running job.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createVideoApi, type Job, type VideoState } from "../../features/video/api.ts";

const POLL_MS = 1000;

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
      setState(await api.state(videoId));
    } catch (e) {
      fail(e);
    }
  }, [api, project, videoId, fail]);

  useEffect(() => {
    void refreshList();
  }, [refreshList]);
  useEffect(() => {
    setJob(null);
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
      try {
        setJobKind(kind);
        setJob(await start());
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );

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
    api,
    run,
    refreshState,
    createVideo,
    fail,
    clearJob: () => setJob(null),
  };
}
export type VideoModel = ReturnType<typeof useVideo>;
