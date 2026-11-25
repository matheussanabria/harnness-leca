---
domain: frontend
module: canvas
feature: canvas-carousel-dock
summary: Fixed, resizable, collapsible side dock of the carousel editor (EP-26.15), with four sections.
paths: [ui/web/src/shared/dock/**, ui/web/src/islands/canvas-carousel/CarouselDock.tsx, ui/web/src/islands/canvas-carousel/useDockState.ts, ui/web/src/islands/canvas-carousel/SlideLayers.tsx, ui/web/src/islands/canvas-carousel/SlideFields.tsx, ui/web/src/islands/canvas-carousel/BrandFields.tsx, tests/carousel-dock.test.js, tests/carousel-layers-browser.test.js]
keywords: [dock, sidebar, barra lateral, redimensionar, recolher, trilho, secoes, camadas, editar, carrossel, ep-26.15]
updated: 2026-11-25
---
# Carousel side dock (story 26.15)

One column replaces the old Editar panel, the Camadas inspector and the Revisao panel. The Atelier prototype is `editor-de-carrosseis` (project design folder, outside git).

| Path | What it does |
|---|---|
| `ui/web/src/shared/dock/dock-state.ts` | Pure state: width 280 to 560 (default 340), collapsed flag, open sections, load and save with injected storage. |
| `ui/web/src/shared/dock/SideDock.tsx` | Column with the resize handle (mouse and arrow keys), width tooltip while dragging, collapse to a 48 px icon rail with the review badge. |
| `ui/web/src/shared/dock/DockSection.tsx`, `dock.css` | Accordion section (several open at once) and the dock styles, including the bottom sheet below 900 px. |
| `ui/web/src/islands/canvas-carousel/useDockState.ts` | Owns the dock state in the editor, saves it in localStorage (`harness.carousel.dock`), lets the toolbar open a section. |
| `ui/web/src/islands/canvas-carousel/CarouselDock.tsx` | Composes the four sections and the rail items. |
| `ui/web/src/islands/canvas-carousel/SlideLayers.tsx` | Slide section: layer list, properties of the picked layer, slide fields. |
| `ui/web/src/islands/canvas-carousel/SlideFields.tsx`, `BrandFields.tsx` | Fields of the current slide and the brand fields shared by all slides. |
