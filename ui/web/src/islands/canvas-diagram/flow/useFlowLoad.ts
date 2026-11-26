// Loads one flow board and reads its flow@1 payload (a foreign or corrupt payload is refused with a message).
import { useEffect, useState } from "react";
import type { DiagramBoard } from "../../../features/diagram/types.ts";
import type { FlowApi } from "../../../features/flow/api.ts";
import { readFlowData } from "../../../features/flow/data.ts";
import type { FlowData } from "../../../features/flow/types.ts";

export type FlowLoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; board: DiagramBoard; data: FlowData };

export function useFlowLoad(api: FlowApi, id: string): { state: FlowLoadState; reload: () => void } {
  const [state, setState] = useState<FlowLoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // `attempt` is the retry trigger: bumping it re-runs the load (also used by "Carregar a versão salva").
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    (async () => {
      try {
        const board = await api.get(id);
        const data = readFlowData(board.data);
        if (!data) throw new Error("Este fluxo tem um formato que o editor não reconhece.");
        if (!cancelled) setState({ status: "ready", board, data });
      } catch (error) {
        if (!cancelled) setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api, id, attempt]);

  return { state, reload: () => setAttempt((value) => value + 1) };
}
