---
domain: frontend
module: canvas
feature: canvas-carousel-dock
summary: Resizable, collapsible side dock with tabs, layer properties and slide handles (EP-26.15, 26.16).
paths: [ui/web/src/features/carousel/estilo.ts, ui/web/src/islands/canvas-carousel/PropsPanel.tsx, ui/web/src/islands/canvas-carousel/LayerStyle.tsx, ui/web/src/islands/canvas-carousel/LayerFields.tsx, ui/web/src/islands/canvas-carousel/LayerHandles.tsx, ui/web/src/islands/canvas-carousel/layer-style.css, tests/carousel-estilo.test.js, tests/carousel-props-browser.test.js, ui/web/src/shared/dock/**, ui/web/src/islands/canvas-carousel/CarouselDock.tsx, ui/web/src/islands/canvas-carousel/useDockState.ts, ui/web/src/islands/canvas-carousel/SlideLayers.tsx, ui/web/src/islands/canvas-carousel/SlideFields.tsx, ui/web/src/islands/canvas-carousel/BrandFields.tsx, tests/carousel-dock.test.js, tests/carousel-layers-browser.test.js]
keywords: [dock, sidebar, barra lateral, redimensionar, recolher, trilho, secoes, camadas, editar, carrossel, ep-26.15]
updated: 2026-11-25
---
# Carousel side dock (stories 26.15 and 26.16)

One column replaces the old Editar panel, the Camadas inspector and the Revisao panel. Tabs: Ambos, Camadas, Propriedades, Carrossel (elements, brand, review). The Atelier prototype is `editor-de-carrosseis` (project design folder, outside git).

| Path | What it does |
|---|---|
| `ui/web/src/shared/dock/dock-state.ts` | Pure state: width 280 to 560 (default 340), collapsed flag, open sections, load and save with injected storage. |
| `ui/web/src/shared/dock/SideDock.tsx` | Column with the resize handle (mouse and arrow keys), width tooltip while dragging, collapse to a 48 px icon rail with the review badge. |
| `ui/web/src/shared/dock/DockSection.tsx`, `dock.css` | Accordion section (several open at once) and the dock styles, including the bottom sheet below 900 px. |
| `ui/web/src/islands/canvas-carousel/useDockState.ts` | Owns the dock state in the editor, saves it in localStorage (`harness.carousel.dock`), lets the toolbar open a section. |
| `ui/web/src/islands/canvas-carousel/CarouselDock.tsx` | Composes the four sections and the rail items. |
| `ui/web/src/islands/canvas-carousel/SlideLayers.tsx` | Layer list with eye, lock, arrows, drag and remove. |
| `ui/web/src/islands/canvas-carousel/SlideFields.tsx`, `BrandFields.tsx` | Fields of the current slide and the brand fields shared by all slides. |
| `ui/web/src/features/carousel/estilo.ts` | Per-layer look (`slide.estilos`): clean on load, `setEstilo`, `resetEstilo`, CSS builder and `styled`, which puts it on the first tag of the layer. |
| `ui/web/src/islands/canvas-carousel/PropsPanel.tsx`, `LayerStyle.tsx` | Properties tab: slide fields or, for a layer, its content and the blocks Posicao, Dimensoes, Layout, Tipografia, Aparencia, Preenchimento, Contorno. |
| `ui/web/src/islands/canvas-carousel/LayerFields.tsx` | Number, select, colour and four-sides fields and the titled block. |
| `ui/web/src/islands/canvas-carousel/LayerHandles.tsx`, `layer-style.css` | Frame, move grip and eight resize handles over the active slide; `layerAt` finds the layer under a click. |
