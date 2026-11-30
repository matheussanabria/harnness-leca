// Data and actions of the batch of clips (EP-28.05): reads lote.json, follows it while it runs, starts, retries,
// cancels and approves one file. The job itself (overall percent, cancel) comes from the video model.
import { useCallback, useEffect, useRef, useState } from "react";
import { VideoApiError } from "../../features/video/api.ts";
import { type Batch, type BatchItem, isActive, refusalText } from "../../features/video/batch-model.ts";
import type { VideoModel } from "./useVideo.ts";

const POLL_MS = 1000;

export function useBatch(m: VideoModel) {
  const { api, videoId } = m;
  const [batch, setBatch] = useState<Batch | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refusal, setRefusal] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    try {
      const next = await api.batch(videoId);
      if (alive.current) setBatch(next);
    } catch (e) {
      if (alive.current) m.fail(e);
    }
  }, [api, videoId, m.fail]);

  useEffect(() => {
    setBatch(null);
    setLoaded(false);
    setRefusal("");
    setNote("");
    void reload().then(() => alive.current && setLoaded(true));
  }, [reload]);

  const active = !!batch && isActive(batch.items);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => void reload(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [active, reload]);

  /** Runs a request that creates a clips job; a server refusal becomes the text shown inside the dialog. */
  const launch = useCallback(
    async (request: () => Promise<{ job: Parameters<VideoModel["adoptJob"]>[1]; batch: Batch }>) => {
      setBusy(true);
      setRefusal("");
      setNote("");
      try {
        const started = await request();
        m.adoptJob("clips", started.job);
        if (alive.current) setBatch(started.batch);
        return true;
      } catch (e) {
        const text =
          e instanceof VideoApiError ? refusalText(e.code, e.message) : "Não foi possível falar com o servidor.";
        if (alive.current) setRefusal(text);
        return false;
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [m.adoptJob],
  );

  const start = useCallback((rev: number) => launch(() => api.startBatch(videoId, rev)), [launch, api, videoId]);
  const retry = useCallback(
    (clipIds?: string[]) => launch(() => api.retryBatch(videoId, clipIds)),
    [launch, api, videoId],
  );

  const cancel = useCallback(async () => {
    const id = batch?.jobId ?? m.job?.id;
    if (!id) return;
    try {
      await api.cancel(id);
      await reload();
    } catch (e) {
      m.fail(e);
    }
  }, [api, batch, m.job, m.fail, reload]);

  const approve = useCallback(
    async (item: BatchItem) => {
      if (!item.output) return;
      try {
        await api.approve(videoId, item.output);
        setNote(`${item.title || "Recorte"} aprovado, preso a este arquivo. Os outros seguem sem aprovação.`);
        await reload();
      } catch (e) {
        m.fail(e);
      }
    },
    [api, videoId, m.fail, reload],
  );

  const job = m.job?.kind === "clips" || m.jobKind === "clips" ? m.job : null;
  const percent = job && (job.status === "queued" || job.status === "running") ? job.percent : 0;
  return {
    batch,
    loaded,
    active,
    percent,
    refusal,
    busy,
    note,
    start,
    retry,
    cancel,
    approve,
    clearRefusal: () => setRefusal(""),
    showRefusal: setRefusal,
  };
}
export type BatchData = ReturnType<typeof useBatch>;
