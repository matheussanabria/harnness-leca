// Which editor to open for the selected board: reads the board kind once per id. A failed read falls back to the
// Mermaid editor, which shows its own error with a retry button.
import { useEffect, useState } from "react";
import type { DiagramApi } from "../../features/diagram/api.ts";

export type BoardKind = "loading" | "diagram" | "flow";

export function useBoardKind(api: DiagramApi, id: string | undefined): BoardKind {
  const [state, setState] = useState<{ id: string; kind: BoardKind } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api
      .get(id)
      .then((board) => !cancelled && setState({ id, kind: board.kind === "flow" ? "flow" : "diagram" }))
      .catch(() => !cancelled && setState({ id, kind: "diagram" }));
    return () => {
      cancelled = true;
    };
  }, [api, id]);

  return id && state?.id === id ? state.kind : "loading";
}
