---
domain: frontend
module: canvas
feature: canvas-carousel-island
summary: Instagram carousel editor (EP-26.01): carousel@1 kind, island, chat <carrossel> blocks, PNG and zip export.
paths: [ui/web/src/islands/canvas-carousel/**, ui/web/src/features/carousel/*.ts, ui/public/js/modules/canvas-chat-carousel.js, ui/public/fonts/carrossel/*, ui/public/js/vendor/html-to-image-1.11.11/*, tests/carousel-*.test.js, tests/fixtures/carousel/*.json]
keywords: [carrossel, carousel, instagram, slides, png, zip, html-to-image, roteiro, chat, canvas, ep-26]
updated: 2026-11-24
---
# Carousel island (story 26.01)

Port of the Carrossel MVP into the Canvas. Boards of kind `carousel` (`data.schema = "carousel@1"`, checked in `ui/server/services/canvas/canvas-kinds.js`) hold the MVP roteiro format with sanitized HTML text. Design view `#/canvas-carousel`, clean address `/carrosseis`, launcher card `carrosseis`. Background images are Canvas assets (`<sha256>.<ext>` in `slide.imagem`).

| File | Responsibility |
|---|---|
| `ui/web/src/features/carousel/types.ts` | Carousel, meta, slide and block types. |
| `ui/web/src/features/carousel/templates.ts` | The six templates (id, name, highlight, cover tone) and the three formats. |
| `ui/web/src/features/carousel/sanitize.ts` | DOM-free inline HTML sanitizer (output rebuilt from a whitelist), markdown-ish roteiro to HTML, HTML to text. |
| `ui/web/src/features/carousel/normalize.ts` | Any input (MVP JSON, chat, stored, plain text with `---`) to a valid carousel; stored documents are only sanitized. |
| `ui/web/src/features/carousel/render.ts` | Slide markup ported from the MVP `montarSlide` (theme, highlight, footer), shared by screen and export. |
| `ui/web/src/features/carousel/commands.ts` | Pure edits: add, duplicate, remove, move, meta, template, field, size, alignment, replace slides. |
| `ui/web/src/features/carousel/chatBridge.ts` | Roteiro JSON published to the chat and `applyCarouselBlocks` (`slides` keeps the brand, `replace` takes all). |
| `ui/web/src/features/carousel/api.ts` | Canvas client for kind `carousel` plus asset upload and asset URLs. |
| `ui/web/src/features/carousel/exportPng.ts` | Lazy html-to-image, slide fonts injected once and inlined as data URLs for the PNG. |
| `ui/web/src/features/carousel/zip.ts` | Stored (no compression) ZIP writer with CRC-32. |
| `ui/web/src/islands/canvas-carousel/main.tsx`, `CarouselIsland.tsx` | Island entry; empty pane when no carousel is selected. |
| `ui/web/src/islands/canvas-carousel/CarouselEditor.tsx` | Editor shell: wires bar, track, format bar, panel, dialogs, chat and export. |
| `ui/web/src/islands/canvas-carousel/useCarouselDoc.ts` | Load, undo/redo with typing coalesced per field, autosave with `rev` and conflict. |
| `ui/web/src/islands/canvas-carousel/SlideTrack.tsx` | Scaled slide cards, contenteditable fields with delegated events; no repaint of the card being typed in. |
| `ui/web/src/islands/canvas-carousel/FormatBar.tsx` | Floating bar: bold, underline, highlight, colour, alignment, size, clear. |
| `ui/web/src/islands/canvas-carousel/Toolbar.tsx`, `SaveStatus.tsx` | Action bar (history, slides, template, format, quality, export) and save status with conflict banner. |
| `ui/web/src/islands/canvas-carousel/SidePanel.tsx` | Brand fields and the selected slide fields, background image upload. |
| `ui/web/src/islands/canvas-carousel/ImportDialog.tsx`, `FeedPreview.tsx` | Roteiro import (JSON or text) and the feed-style preview. |
| `ui/web/src/islands/canvas-carousel/useExport.ts`, `useCarouselChat.ts` | PNG, zip and JSON downloads plus image shrinking; chat window-event glue. |
| `ui/web/src/islands/canvas-carousel/carousel.css`, `slides.css` | Editor chrome on the shell variables; the MVP templates ported verbatim. |
| `ui/public/js/modules/canvas-chat-carousel.js` | Chat rules for the roteiro, `<carrossel>` extraction and the starter document; used by `canvas-chat-bridge.js`. |
| `ui/public/fonts/carrossel/*` | Local slide fonts (OFL) and Font Awesome Free webfonts as family "Carrossel FA", with `fonts.css`. |
| `ui/public/js/vendor/html-to-image-1.11.11/html-to-image.js` | html-to-image 1.11.11 (MIT), loaded on the first export. |
| `tests/carousel-kind.test.js`, `carousel-model.test.js`, `carousel-wiring.test.js`, `carousel-browser.test.js` | CP-01 to CP-10: store kind, pure core, shell wiring, real browser. |
| `tests/fixtures/carousel/*.json` | The MVP example and the two Codificadores de Negocios roteiros. |
