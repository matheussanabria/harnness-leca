// Data of the "Recortes" step (EP-28.04): the clip list with a debounced save, the words and the overview.
import { useCallback, useEffect, useRef, useState } from "react";
import { VideoApiError } from "../../features/video/api.ts";
import { type Clip, type ClipsDoc, sortClips, type Word } from "../../features/video/clips-model.ts";
import type { Overview } from "../../features/video/clips-view.ts";
import type { VideoModel } from "./useVideo.ts";

export type SaveState = "idle" | "pending" | "saving" | "saved" | "stale" | "error";
export type Load = "loading" | "ready" | "error";

const DEBOUNCE_MS = 600;
const OVERVIEW_ISSUES: Record<string, string> = {
  no_transcription: "A visão geral precisa da transcrição.",
  no_audio: "A visão geral precisa do áudio extraído; a linha do tempo fica sem os gráficos.",
};

export function useClips(m: VideoModel) {
  const { api, videoId } = m;
  const source = m.state?.sources[0] ?? null;
  const [doc, setDoc] = useState<ClipsDoc | null>(null);
  const [load, setLoad] = useState<Load>("loading");
  const [words, setWords] = useState<Word[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [overviewIssue, setOverviewIssue] = useState("");
  const [save, setSave] = useState<SaveState>("idle");
  const [saveMessage, setSaveMessage] = useState("");
  const docRef = useRef<ClipsDoc | null>(null);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    docRef.current = null;
    dirty.current = false;
    setDoc(null);
    setLoad("loading");
    setSave("idle");
    setOverview(null);
    setOverviewIssue("");
    api
      .clips(videoId)
      .then((next) => {
        if (!alive) return;
        docRef.current = next;
        setDoc(next);
        setLoad("ready");
      })
      .catch((e) => {
        if (!alive) return;
        setLoad("error");
        m.fail(e);
      });
    api
      .words(videoId)
      .then((r) => alive && setWords(r.words))
      .catch(m.fail);
    api
      .overview(videoId)
      .then((o) => alive && setOverview(o))
      .catch(
        (e) =>
          alive &&
          setOverviewIssue(OVERVIEW_ISSUES[(e as VideoApiError).code] ?? "Não foi possível ler a visão geral."),
      );
    return () => {
      alive = false;
    };
  }, [api, videoId, m.fail]);

  const flush = useCallback(async () => {
    const current = docRef.current;
    if (!current || !dirty.current) return;
    if (inflight.current) {
      timer.current = window.setTimeout(() => void flush(), DEBOUNCE_MS);
      return;
    }
    inflight.current = true;
    dirty.current = false;
    setSave("saving");
    try {
      const saved = await api.saveClips(videoId, { ...current, source: source ?? current.source });
      const latest = docRef.current ?? current;
      // Edits made while saving stay; only the rev moves on.
      docRef.current = dirty.current ? { ...latest, rev: saved.rev } : saved;
      setDoc(docRef.current);
      setSave(dirty.current ? "pending" : "saved");
    } catch (e) {
      if (e instanceof VideoApiError && e.code === "stale_clips") {
        dirty.current = false;
        try {
          docRef.current = await api.clips(videoId);
          setDoc(docRef.current);
        } catch (reloadError) {
          m.fail(reloadError);
        }
        setSave("stale");
        setSaveMessage(
          "A lista mudou em outro lugar. Recarreguei a versão salva; as suas últimas alterações não foram aplicadas.",
        );
      } else {
        dirty.current = true;
        setSave("error");
        setSaveMessage(e instanceof Error ? e.message : "Não foi possível salvar a lista.");
      }
    } finally {
      inflight.current = false;
    }
  }, [api, videoId, source, m.fail]);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      void flush();
    },
    [flush],
  );

  const setItems = useCallback(
    (update: (items: Clip[]) => Clip[]) => {
      const current = docRef.current;
      if (!current) return;
      docRef.current = { ...current, items: sortClips(update(current.items)) };
      setDoc(docRef.current);
      dirty.current = true;
      setSave("pending");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [flush],
  );

  const saveNow = useCallback(() => {
    window.clearTimeout(timer.current);
    return flush();
  }, [flush]);

  /** Saves what is pending and gives the revision of the saved list, or null when it could not be saved. */
  const settle = useCallback(async () => {
    const idle = async () => {
      for (let i = 0; i < 50 && inflight.current; i++) await new Promise((r) => window.setTimeout(r, 100));
    };
    window.clearTimeout(timer.current);
    await idle();
    await flush();
    await idle();
    return dirty.current || !docRef.current ? null : docRef.current.rev;
  }, [flush]);

  /** Reads the list again (the suggestion job wrote into it). Null when unsaved edits could not be kept first. */
  const reload = useCallback(async () => {
    if ((await settle()) === null) return null;
    try {
      const next = await api.clips(videoId);
      docRef.current = next;
      setDoc(next);
      return next.items;
    } catch (e) {
      m.fail(e);
      return null;
    }
  }, [api, videoId, settle, m.fail]);

  return {
    items: doc?.items ?? [],
    reload,
    load,
    settle,
    words,
    overview,
    overviewIssue,
    save,
    saveMessage,
    setItems,
    saveNow,
  };
}
export type ClipsData = ReturnType<typeof useClips>;
