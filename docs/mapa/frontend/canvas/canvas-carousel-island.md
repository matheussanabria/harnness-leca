---
domain: frontend
module: canvas
feature: canvas-carousel-island
summary: Instagram carousel editor (EP-26): carousel@1 kind, island, chat blocks, profile brand kit, PNG and zip export.
paths: [ui/web/src/islands/canvas-carousel/**, ui/public/js/modules/canvas-chat-carousel.js, ui/public/fonts/carrossel/*, ui/public/js/vendor/html-to-image-1.11.11/*, tests/carousel-*.test.js, tests/fixtures/carousel/*.json]
keywords: [carrossel, carousel, instagram, slides, png, zip, html-to-image, roteiro, chat, canvas, ep-26, marca, perfil, contraste, paleta, briefing, funil, estrutura, gancho, cta, revisor, review]
updated: 2026-11-24
---
# Carousel island (stories 26.01 to 26.06)

The pure core (`ui/web/src/features/carousel/`) is mapped in `canvas-carousel-core.md`.

Port of the Carrossel MVP into the Canvas. Boards of kind `carousel` (`data.schema = "carousel@1"`, checked in `ui/server/services/canvas/canvas-kinds.js`) hold the MVP roteiro format with sanitized HTML text. Design view `#/canvas-carousel`, clean address `/carrosseis`, launcher card `carrosseis`. Background images are Canvas assets (`<sha256>.<ext>` in `slide.imagem`).

| File | Responsibility |
|---|---|
| `ui/web/src/islands/canvas-carousel/main.tsx`, `CarouselIsland.tsx` | Island entry; empty pane when no carousel is selected. |
| `ui/web/src/islands/canvas-carousel/CarouselEditor.tsx` | Editor shell: wires bar, track, format bar, panel, dialogs, chat and export. |
| `ui/web/src/islands/canvas-carousel/useCarouselDoc.ts` | Load, undo/redo with typing coalesced per field, autosave with `rev` and conflict. |
| `ui/web/src/islands/canvas-carousel/SlideTrack.tsx` | Scaled slide cards, contenteditable fields with delegated events; no repaint of the card being typed in. |
| `ui/web/src/islands/canvas-carousel/FormatBar.tsx` | Floating bar: bold, underline, highlight, colour, alignment, size, clear. |
| `ui/web/src/islands/canvas-carousel/Toolbar.tsx`, `SaveStatus.tsx` | Action bar (history, slides, template, format, quality, export) and save status with conflict banner. |
| `ui/web/src/islands/canvas-carousel/SidePanel.tsx` | Brand fields and the selected slide fields, background image upload. |
| `ui/web/src/islands/canvas-carousel/ImportDialog.tsx`, `FeedPreview.tsx` | Roteiro import (JSON or text) and the feed-style preview. |
| `ui/web/src/islands/canvas-carousel/useExport.ts`, `useCarouselChat.ts` | PNG, zip and JSON downloads plus image shrinking; chat window-event glue. |
| `ui/web/src/islands/canvas-carousel/useBusinessProfile.ts`, `ProfileSection.tsx` | Loads and saves the project profile; side-panel section with brand fields and the "Aplicar marca" button. |
| `ui/web/src/islands/canvas-carousel/BriefingDialog.tsx`, `BriefingPreview.tsx` | Briefing dialog (stage, awareness, angle, structure, CTA, goal) with the structure preview and the skeleton button. |
| `ui/web/src/islands/canvas-carousel/EditorDialogs.tsx` | Import, briefing and feed dialogs, split out of the editor shell (one dialog at a time). |
| `ui/web/src/islands/canvas-carousel/ReviewPanel.tsx`, `useReview.ts` | Review panel grouped by slide with the chat request button; hook that runs the text checks and the delayed contrast pass and sends the chat prefill event. |
| `ui/web/src/islands/canvas-carousel/CoverDialog.tsx` | Hook variations dialog: current cover, variants with angle, origin and length, angle choice, templates and chat request. |
| `ui/web/src/islands/canvas-carousel/ResultsDialog.tsx`, `ResultsCompare.tsx` | Results dialog: this carousel's publications and form; comparison table by angle or structure across the project. |
| `ui/web/src/islands/canvas-carousel/SlideInspector.tsx` | Atelier-style inspector opened by the toolbar Camadas button: tabs Camadas, Propriedades and Carrossel on the shared shell; turns tree callbacks into pure commands. |
| `ui/web/src/islands/canvas-carousel/PropertiesTab.tsx` | Properties of the selected layer: alignment and size, icon, block layout, chips, and the content of an extra element. |
| `ui/web/src/islands/canvas-carousel/ElementsSection.tsx` | Slot layout of the fixed elements (top and bottom), now inside the Carrossel tab. |
| `ui/web/src/shared/inspector/*` | Generic inspector (types, InspectorShell, LayerTree with eye, lock, arrows, drag and remove, inspector.css): no editor knowledge, ready for the Atelier tree. |
| `ui/web/src/islands/canvas-carousel/BrandsSection.tsx` | Side-panel list of the profile brands (main and variations) with apply and remove, and the form that saves a new brand. |
| `ui/web/src/islands/canvas-carousel/useEditorKeys.ts` | Editor shortcuts (undo, redo, previous and next slide), split out of the editor shell. |
| `ui/web/src/islands/canvas-carousel/carousel.css`, `slides.css` | Editor chrome on the shell variables; the MVP templates ported verbatim. `carousel-panels.css` holds the dialogs and panels of 26.03 to 26.10; `slides-chrome.css` the progress bar and segments. |
| `ui/public/js/modules/canvas-chat-carousel.js` | Chat rules for the roteiro, `<carrossel>` extraction, the starter document and the composer prefill (`harness:chat-prefill`); used by `canvas-chat-bridge.js`. |
| `ui/public/fonts/carrossel/*` | Local slide fonts (OFL) and Font Awesome Free webfonts as family "Carrossel FA", with `fonts.css`. |
| `ui/public/js/vendor/html-to-image-1.11.11/html-to-image.js` | html-to-image 1.11.11 (MIT), loaded on the first export. |
| `tests/carousel-kind.test.js`, `carousel-model.test.js`, `carousel-wiring.test.js`, `carousel-browser.test.js` | CP-01 to CP-10: store kind, pure core, shell wiring, real browser. |
| `tests/carousel-brand.test.js`, `carousel-brand-browser.test.js` | EP-26.02 CP-05 to CP-08: contrast with extreme colours, font fallback, stored palette, prompt summary, real browser. |
| `tests/carousel-briefing.test.js`, `carousel-briefing-browser.test.js` | EP-26.03 CP-01 to CP-06: library rules, briefing reload, ranking, prompt, skeleton, real browser. |
| `tests/carousel-review.test.js`, `carousel-review-browser.test.js` | EP-26.05 CP-01 to CP-07: text checks, numbers against the profile, contrast with a stubbed DOM, chat prefill, real browser. |
| `tests/carousel-language.test.js` | EP-26.13 CP-01 to CP-04: language checks and the one-ask chat rule. |
| `tests/carousel-covers.test.js`, `carousel-covers-browser.test.js` | EP-26.06 CP-01 to CP-06: stored variants, order and cap, swap with the cover, templates and chat request, capas block, real browser. |
| `tests/carousel-results.test.js`, `carousel-results-browser.test.js` | EP-26.08 CP-01 to CP-06: stored publications, draft, weighted rates, comparison, loadAll, real browser. |
| `tests/carousel-chrome.test.js`, `carousel-chrome-browser.test.js`, `fixtures/carousel/render-baseline.json` | EP-26.10 CP-01 to CP-05: byte parity with the MVP render, slots and progress, swipe texts, layers, real browser. |
| `tests/carousel-layers.test.js`, `carousel-layers-browser.test.js` | EP-26.14 CP-01 to CP-07: groups, locks, drag, elements, normalization, starter and chat example, real browser. |
| `tests/carousel-formats.test.js` | EP-26.11 CP-01 to CP-04: destinations and export sizes, stored destination, format classes, real thumbnail and reel export. |
| `tests/carousel-brands.test.js` | EP-26.12 CP-01 to CP-03: marca.variacoes contract, brand options with contrast, real browser flow. |
| `tests/fixtures/carousel/*.json` | The MVP example and the two Codificadores de Negocios roteiros. |
