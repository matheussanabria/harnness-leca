// Canvas diagram island (stories 21.04 and 21.08). Embedded in the Design workspace: the side catalog picks the board
// (params[0]) and the board kind decides the editor: Mermaid text, or the Flow editor (islands/canvas-diagram/flow, loaded lazily with React Flow).
import { lazy, Suspense, useMemo } from "react";
import { createDiagramApi } from "../../features/diagram/api.ts";
import { createFlowApi } from "../../features/flow/api.ts";
import { EmptyPane } from "../../shared/EmptyPane";
import type { IslandProps } from "../../shared/island";
import { DiagramEditor } from "./DiagramEditor";
import { useBoardKind } from "./useBoardKind";
import "./diagram.css";

const FlowEditor = lazy(() => import("./flow/FlowEditor").then((module) => ({ default: module.FlowEditor })));

function Loading({ children }: { children: string }) {
  return (
    <p className="diagram-notice" role="status">
      <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" /> {children}
    </p>
  );
}

export function DiagramIsland({ slug, params }: IslandProps) {
  const api = useMemo(() => createDiagramApi(slug), [slug]);
  const flowApi = useMemo(() => createFlowApi(slug), [slug]);
  const id = params[0];
  const kind = useBoardKind(api, id);
  if (!id) {
    return (
      <div className="diagram-island">
        <EmptyPane
          icon="fa-diagram-project"
          title="Nenhum diagrama aberto"
          hint="Escolha um diagrama no catálogo ou crie um novo."
        />
      </div>
    );
  }
  return (
    <div className="diagram-island">
      {kind === "loading" && <Loading>Abrindo</Loading>}
      {kind === "flow" && (
        <Suspense fallback={<Loading>Carregando o editor de fluxo</Loading>}>
          <FlowEditor api={flowApi} id={id} />
        </Suspense>
      )}
      {kind === "diagram" && <DiagramEditor api={api} id={id} />}
    </div>
  );
}
