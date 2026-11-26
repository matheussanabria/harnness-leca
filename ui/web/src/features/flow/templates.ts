// Starter document of "Novo > Fluxo": start, one step and an end, already connected. Mirrored by
// ui/public/js/modules/design-canvas-diagram-templates.js (the legacy shell has no bundler); a test checks parity.
import type { FlowData } from "./types.ts";

export const FLOW_TEMPLATE_TITLE = "Novo fluxo";

export function starterFlow(): FlowData {
  return {
    schema: "flow@1",
    purpose: "doc",
    graph: {
      nodes: [
        { id: "n1", type: "start", label: "Início", params: {} },
        { id: "n2", type: "step", label: "Passo", params: {} },
        { id: "n3", type: "end", label: "Fim", params: {} },
      ],
      edges: [
        { id: "e1", from: "n1", to: "n2" },
        { id: "e2", from: "n2", to: "n3" },
      ],
    },
    layout: {
      positions: { n1: { x: 40, y: 120 }, n2: { x: 260, y: 120 }, n3: { x: 480, y: 120 } },
    },
  };
}
