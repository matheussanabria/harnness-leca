// Autosave wiring of the open flow: debounced saves with the server revision, conflict handling, rename.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoardApiError } from "../../../features/canvas/apiBase.ts";
import { createAutosave, type SaveState } from "../../../features/canvas/autosave.ts";
import type { FlowApi } from "../../../features/flow/api.ts";
import { createFlowSession } from "../../../features/flow/session.ts";
import type { FlowData } from "../../../features/flow/types.ts";

const SAVE_DELAY_MS = 1000;

export interface FlowSave {
  saveState: SaveState;
  errorMessage: string;
  /** Call on every change of the document. */
  touch: (data: FlowData) => void;
  rename: (title: string) => Promise<void>;
  /** "Manter a minha": adopts the server revision and saves the local document over it. */
  keepMine: () => Promise<void>;
}

export function useFlowSave(api: FlowApi, id: string, startRev: number): FlowSave {
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const latest = useRef<FlowData | null>(null);
  const session = useMemo(() => createFlowSession(api, id, { rev: startRev }), [api, id, startRev]);

  const autosave = useMemo(
    () =>
      createAutosave({
        delayMs: SAVE_DELAY_MS,
        isConflict: (error) => error instanceof BoardApiError && error.isConflict,
        onState: (state, error) => {
          setSaveState(state);
          setErrorMessage(error instanceof Error ? error.message : "");
        },
        save: async () => {
          if (latest.current) await session.save(latest.current);
        },
      }),
    [session],
  );

  useEffect(() => {
    const onLeave = () => void autosave.flush();
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      void autosave.flush(); // saves pending edits when leaving; no dispose so StrictMode re-runs stay valid
    };
  }, [autosave]);

  const touch = useCallback(
    (data: FlowData) => {
      latest.current = data;
      autosave.touch();
    },
    [autosave],
  );

  const rename = useCallback(
    async (title: string) => {
      await autosave.flush();
      try {
        await session.rename(title);
      } catch (error) {
        if (error instanceof BoardApiError && error.isConflict) setSaveState("conflict");
        throw error;
      }
    },
    [autosave, session],
  );

  const keepMine = useCallback(async () => {
    session.adopt((await api.get(id)).rev);
    autosave.resume();
    autosave.touch();
  }, [api, id, session, autosave]);

  return { saveState, errorMessage, touch, rename, keepMine };
}
