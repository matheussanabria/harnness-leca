// "Organizar": loads ELK on demand (in a Web Worker), lays the graph out and applies the positions as ONE history
// step on the newest document, then frames the view. Also used to place a flow that arrives without coordinates.
import { useReactFlow } from "@xyflow/react";
import { useCallback, useState } from "react";
import { setPositions } from "../../../features/flow/commands.ts";
import { loadElk } from "../../../features/flow/elkLoader.ts";
import { type LayoutDirection, layoutFlow } from "../../../features/flow/layout.ts";
import { FIT } from "./fit.ts";
import type { FlowDoc } from "./useFlowDoc.ts";

export interface FlowLayoutApi {
  busy: boolean;
  run: (direction: LayoutDirection) => Promise<void>;
}

export function useFlowLayout(editor: FlowDoc, onNotice: (message: string) => void): FlowLayoutApi {
  const flow = useReactFlow();
  const [busy, setBusy] = useState(false);
  const { latest, update } = editor;

  const run = useCallback(
    async (direction: LayoutDirection) => {
      setBusy(true);
      try {
        const positions = await layoutFlow(latest().graph, direction, await loadElk());
        if (update((doc) => setPositions(doc, positions))) {
          // The nodes move on the next render; frame them once they are there.
          setTimeout(() => void flow.fitView({ ...FIT, duration: 200 }), 60);
        }
      } catch (error) {
        onNotice(
          error instanceof Error ? `Não foi possível organizar: ${error.message}` : "Não foi possível organizar.",
        );
      } finally {
        setBusy(false);
      }
    },
    [flow, latest, update, onNotice],
  );

  return { busy, run };
}
