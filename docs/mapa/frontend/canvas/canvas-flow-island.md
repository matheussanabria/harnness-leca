---
domain: frontend
module: canvas
feature: canvas-flow-island
summary: Flow editor (EP-21.08): palette, React Flow canvas, properties panel, shortcuts, autosave, export, in the Diagramas tab.
paths: [ui/web/src/islands/canvas-diagram/flow/*, ui/web/src/islands/canvas-diagram/useBoardKind.ts, tests/flow-island-*.test.js, tests/flow-layout-browser.test.js, docs/features/flow-island/*]
keywords: [flow, fluxo, react flow, xyflow, ilha, paleta, nos, portas, propriedades, atalhos, autosave, conflito, exportar, diagramas, 21.08]
updated: 2026-11-26
---
# Flow island (story 21.08)

The editor of `flow@1` boards. It is **not** a separate island: it lives in `islands/canvas-diagram/flow/` because the build treats every folder directly under `islands/` as an island with its own `main.tsx`. `DiagramIsland.tsx` reads the board kind (`useBoardKind.ts`) and mounts either the Mermaid editor or this one, loaded with `React.lazy`, so React Flow (about 25 KB of editor code plus the shared xyflow chunk) costs nothing until a flow is opened. The pure model is mapped in `canvas-flow-model.md`.

Shell wiring (plain JS): the "Novo" menu of the Diagramas tab ends with "Fluxo" (`fa-route`, creates a `flow` board); the diagram catalog lists `diagram` and `flow` boards with a "Fluxo" badge. See `canvas-diagram-island.md` for the catalog files.

| File | Responsibility |
|---|---|
| `ui/web/src/islands/canvas-diagram/useBoardKind.ts` | Reads the kind of the selected board once; a failed read falls back to the Mermaid editor, which shows its own error. |
| `ui/web/src/islands/canvas-diagram/flow/FlowEditor.tsx` | Load states, title rename, notices, conflict banner, workspace (palette, canvas, panel) and the focus hand-back after a shortcut. |
| `ui/web/src/islands/canvas-diagram/flow/FlowCanvas.tsx` | React Flow: nodes and edges derived from the document, drag as one `moveNode`, connect with the model's reasons, drop from the palette, fit the view when no viewport is saved. |
| `ui/web/src/islands/canvas-diagram/flow/FlowNodeView.tsx` | One node component driven by the catalog (ports as handles, decision outputs labelled). |
| `ui/web/src/islands/canvas-diagram/flow/Palette.tsx`, `addNode.ts` | Palette chips (drag or click) and the pure "node centered on a point, snapped to the grid". |
| `ui/web/src/islands/canvas-diagram/flow/PropsPanel.tsx` | Label, type, group and params of the selected node; the selected edge can be deleted. |
| `ui/web/src/islands/canvas-diagram/flow/FlowBar.tsx`, `FlowExportMenu.tsx` | Title, purpose, undo, redo, duplicate, delete, save status; export menu (SVG, PNG, JSON). |
| `ui/web/src/islands/canvas-diagram/flow/useFlowDoc.ts`, `useFlowActions.ts` | Document with history and selection; actions shared by buttons and keys (Delete, Ctrl+Z, Ctrl+Y, Ctrl+D, arrows). |
| `ui/web/src/islands/canvas-diagram/flow/useFlowLoad.ts`, `useFlowSave.ts` | Load and read the payload; debounced autosave with `rev` and conflict handling. |
| `ui/web/src/islands/canvas-diagram/flow/flow.css` | Layout and node styles from the shell variables. |
| `tests/flow-island-logic.test.js` | Pure logic and wiring: add node, type change, duplicate, session, reader, export plan, starter parity, catalog kinds, build layout (CP-01, 02, 05, 07, 08, 09). |
| `tests/flow-island-browser.test.js` | Real Chrome and real server: create, palette, connect and refusals, panel, shortcuts, cycles, autosave and conflict, export (CP-01 to CP-09). |
| `ui/web/src/islands/canvas-diagram/flow/FlowLayoutMenu.tsx`, `useFlowLayout.ts`, `fit.ts` | EP-21.09: the Organizar menu (left to right, top to bottom); the hook loads ELK, applies the positions as one history step on the newest document and frames the view; also places a flow stored without coordinates once, on open. |
