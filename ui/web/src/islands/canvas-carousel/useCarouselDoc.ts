// Open carousel: load, undo/redo history and autosave with the server revision (a stale tab gets a conflict, not
// a silent overwrite). Typing in one field is coalesced into a single history step, like the MVP's debounced commit.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoardApiError } from "../../features/canvas/apiBase.ts";
import { createAutosave, type SaveState } from "../../features/canvas/autosave.ts";
import type { CarouselApi } from "../../features/carousel/api.ts";
import { normalize } from "../../features/carousel/normalize.ts";
import type { CarouselData } from "../../features/carousel/types.ts";
import { createHistory, type History, push, redo, undo } from "../../features/mindmap/history.ts";

const SAVE_DELAY_MS = 800;
const COALESCE_MS = 1200;

export type LoadStatus =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; title: string };

export interface CarouselDoc {
  load: LoadStatus;
  data: CarouselData | null;
  index: number;
  setIndex: (i: number) => void;
  /** Records a new document. `coalesce` merges consecutive edits with the same key into one undo step. */
  apply: (next: CarouselData, options?: { index?: number; coalesce?: string }) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  saveState: SaveState;
  saveError: string;
  keepMine: () => Promise<void>;
  reload: () => void;
}

export function useCarouselDoc(api: CarouselApi, id: string): CarouselDoc {
  const [load, setLoad] = useState<LoadStatus>({ status: "loading" });
  const [history, setHistory] = useState<History<CarouselData> | null>(null);
  const [index, setIndexState] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const rev = useRef(0);
  const latest = useRef<CarouselData | null>(null);
  const lastEdit = useRef({ key: "", at: 0 });

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: "loading" });
    api.get(id).then(
      (board) => {
        if (cancelled) return;
        const data = normalize(board.data);
        rev.current = board.rev;
        latest.current = data;
        setHistory(createHistory(data));
        setIndexState(0);
        setLoad({ status: "ready", title: board.title });
      },
      (error) =>
        !cancelled && setLoad({ status: "error", message: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      cancelled = true;
    };
  }, [api, id, attempt]);

  const autosave = useMemo(
    () =>
      createAutosave({
        delayMs: SAVE_DELAY_MS,
        isConflict: (error) => error instanceof BoardApiError && error.isConflict,
        onState: (state, error) => {
          setSaveState(state);
          setSaveError(error instanceof Error ? error.message : "");
        },
        save: async () => {
          if (!latest.current) return;
          const board = await api.update(id, { rev: rev.current, data: latest.current });
          rev.current = board.rev;
        },
      }),
    [api, id],
  );

  useEffect(() => {
    const onLeave = () => void autosave.flush();
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      void autosave.flush();
    };
  }, [autosave]);

  const commit = useCallback(
    (next: History<CarouselData>) => {
      setHistory(next);
      latest.current = next.present;
      autosave.touch();
    },
    [autosave],
  );

  const apply = useCallback<CarouselDoc["apply"]>(
    (next, options = {}) => {
      setHistory((current) => {
        if (!current || next === current.present) return current;
        const now = Date.now();
        const same =
          !!options.coalesce && options.coalesce === lastEdit.current.key && now - lastEdit.current.at < COALESCE_MS;
        lastEdit.current = { key: options.coalesce ?? "", at: now };
        const updated = same ? { ...current, present: next, future: [] } : push(current, next);
        latest.current = updated.present;
        return updated;
      });
      autosave.touch();
      if (options.index !== undefined) setIndexState(options.index);
    },
    [autosave],
  );

  const step = useCallback(
    (fn: typeof undo) => {
      if (!history) return;
      const next = fn(history);
      if (next === history) return;
      lastEdit.current = { key: "", at: 0 };
      commit(next);
      setIndexState((i) => Math.min(i, next.present.slides.length - 1));
    },
    [history, commit],
  );

  const keepMine = useCallback(async () => {
    const board = await api.get(id);
    rev.current = board.rev;
    autosave.resume();
    autosave.touch();
  }, [api, id, autosave]);

  const data = history?.present ?? null;
  const setIndex = useCallback(
    (i: number) => setIndexState(() => (data ? Math.max(0, Math.min(data.slides.length - 1, i)) : 0)),
    [data],
  );

  return {
    load,
    data,
    index,
    setIndex,
    apply,
    undo: () => step(undo),
    redo: () => step(redo),
    canUndo: !!history?.past.length,
    canRedo: !!history?.future.length,
    saveState,
    saveError,
    keepMine,
    reload: () => setAttempt((n) => n + 1),
  };
}
