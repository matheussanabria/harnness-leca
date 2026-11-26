---
domain: frontend
module: canvas
feature: canvas-flow-model
summary: Pure flow@1 model (EP-21.07/21.09): catalog, validation, cycles, commands, history, adapter, ELK layout.
paths: [ui/web/src/features/flow/*.ts, tests/flow-*.test.js, docs/features/flow-model/*, docs/features/flow-layout/*]
keywords: [elk, layout, organizar, flow, fluxo, flow@1, react flow, grafo, nos, arestas, portas, ciclo, validacao, comandos, desfazer, adaptador, 21.07]
updated: 2026-11-26
---
# Flow model (story 21.07)

No DOM and no `@xyflow/react` (a test enforces it): everything is pure and tested through Node type stripping. The editor island that will use it is story 21.08 (`ui/web/src/islands/canvas-diagram/flow/`, mapped in `canvas-flow-island.md`). The contract is `flow@1` in ADR-014; the server only checks the shallow shape in `ui/server/services/canvas/canvas-kinds.js`.

| File | Responsibility |
|---|---|
| `ui/web/src/features/flow/types.ts` | `FlowData` (`graph` and `layout` kept apart), nodes, edges, limits (500 nodes, 2000 edges). |
| `ui/web/src/features/flow/nodeTypes.ts` | Node type catalog as data (start, end, step, decision, agent, tool, note) with ports, color, FontAwesome icon; `resolvePort`. |
| `ui/web/src/features/flow/cycles.ts` | Iterative cycle queries: `findCycleNodes` (Tarjan), `wouldCloseCycle`, `canReach`. |
| `ui/web/src/features/flow/validate.ts` | `validateFlow(unknown)`: schema, limits, duplicate ids, unknown types, dangling edges, ports, cycles (executable only). |
| `ui/web/src/features/flow/commands.ts` | Immutable commands (add, rename, setParam, move, connect, delete, group, purpose, duplicate, setNodeType, setPositions) and `canConnect` with the refusal reason. A refused command returns the same reference. |
| `ui/web/src/features/flow/history.ts` | Undo/redo; re-exports the generic stack of `features/mindmap/history.ts`. |
| `ui/web/src/features/flow/adapt.ts` | `toReactFlow` and `fromReactFlow` with structural types; params, group, purpose and viewport survive the round trip. |
| `tests/flow-model.test.js` | CP-01 to CP-11: catalog, validation, commands, history. |
| `tests/flow-adapt.test.js` | CP-12 (round trip) and CP-13 (no `@xyflow/react` import, files under 250 lines). |
| `docs/features/flow-model/` | Dossier: `_status.md` and `02-bdd.feature`. |
| `ui/web/src/features/flow/ids.ts` | Random ids for new nodes and edges (`newId`), safe across two open tabs. |
| `ui/web/src/features/flow/api.ts`, `session.ts` | Typed client of the `flow` boards and the save session that carries the `rev` (409 on a stale tab). |
| `ui/web/src/features/flow/data.ts` | `readFlowData`: lenient reader of the stored payload (a flow with rule violations still opens). |
| `ui/web/src/features/flow/templates.ts` | Starter flow of "Novo > Fluxo"; mirrored by `design-canvas-diagram-templates.js` (parity tested). |
| `ui/web/src/features/flow/toSvg.ts`, `exportPlan.ts` | SVG built from the model (not the DOM) and the plan of each export (svg, png, json). |
| `ui/web/src/features/flow/layout.ts` | Automatic layout (EP-21.09): `layoutFlow(graph, direction, elk)` returns grid-snapped `layout.positions` through an injected ELK engine (layered, fixed spacing, RIGHT or DOWN); never touches `graph`; `missingPositions` spots a flow with no coordinates. |
| `ui/web/src/features/flow/elkLoader.ts` | Loads ELK on demand in a Web Worker (`elk-api` chunk plus the 1.6 MB `elk-worker.min.js` asset). Browser only. |
| `tests/flow-layout.test.js` | CP-01 to CP-05 and the no-static-import rule (CP-08), with the real bundled ELK in Node. |
| `tests/flow-layout-browser.test.js` | Organizar in Chrome: one undo step, ELK only on demand and in a Worker, flow without coordinates (CP-06 to CP-08). |
| `docs/features/flow-layout/` | Dossier of story 21.09: `_status.md` and `02-bdd.feature`. |
