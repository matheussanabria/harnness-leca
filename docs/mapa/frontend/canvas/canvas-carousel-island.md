---
domain: frontend
module: canvas
feature: canvas-carousel-island
summary: Instagram carousel editor (EP-26): carousel@1 kind, island, chat blocks, profile brand kit, PNG and zip export.
paths: [ui/web/src/islands/canvas-carousel/**, ui/web/src/features/carousel/*.ts, ui/web/src/features/carousel/library/*.ts, ui/public/js/modules/canvas-chat-carousel.js, ui/public/fonts/carrossel/*, ui/public/js/vendor/html-to-image-1.11.11/*, tests/carousel-*.test.js, tests/fixtures/carousel/*.json]
keywords: [carrossel, carousel, instagram, slides, png, zip, html-to-image, roteiro, chat, canvas, ep-26, marca, perfil, contraste, paleta, briefing, funil, estrutura, gancho, cta, revisor, review]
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
| `ui/web/src/features/carousel/brand.ts` | Brand kit (EP-26.02): WCAG contrast maths, palette from the profile colours with text at 4.5:1 or more, local font match, `applyBrand`, stored palette check. |
| `ui/web/src/features/carousel/profileApi.ts`, `profilePrompt.ts` | Business-profile client and the short profile summary (placeholders left out, 1200 chars) sent to the chat with the roteiro. |
| `ui/web/src/features/carousel/briefing.ts` | Briefing (EP-26.03) in `meta.briefing`: known ids only, structures ranked by stage and awareness, short prompt with only the chosen pieces, slide skeleton. |
| `ui/web/src/features/carousel/library/structures.ts` | The 11 narrative structures: role, slide type, layout and writer guide per slide, stages, awareness levels and CTAs. |
| `ui/web/src/features/carousel/library/funnel.ts` | Funnel stages with triggers, Schwartz awareness levels, angles with fill-in hooks, CTA types and the ethics line (from the sales guide). |
| `ui/web/src/features/carousel/review.ts` | Automatic review (EP-26.05): lengths, one idea, CTA count and place, numbers missing from the profile, urgency, emoji, small type, briefing fit; review prompt for the chat. |
| `ui/web/src/features/carousel/reviewContrast.ts` | Contrast part of the review, measured on the painted slides (markers included, image slides skipped). |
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
| `ui/web/src/islands/canvas-carousel/carousel.css`, `slides.css` | Editor chrome on the shell variables; the MVP templates ported verbatim. |
| `ui/public/js/modules/canvas-chat-carousel.js` | Chat rules for the roteiro, `<carrossel>` extraction, the starter document and the composer prefill (`harness:chat-prefill`); used by `canvas-chat-bridge.js`. |
| `ui/public/fonts/carrossel/*` | Local slide fonts (OFL) and Font Awesome Free webfonts as family "Carrossel FA", with `fonts.css`. |
| `ui/public/js/vendor/html-to-image-1.11.11/html-to-image.js` | html-to-image 1.11.11 (MIT), loaded on the first export. |
| `tests/carousel-kind.test.js`, `carousel-model.test.js`, `carousel-wiring.test.js`, `carousel-browser.test.js` | CP-01 to CP-10: store kind, pure core, shell wiring, real browser. |
| `tests/carousel-brand.test.js`, `carousel-brand-browser.test.js` | EP-26.02 CP-05 to CP-08: contrast with extreme colours, font fallback, stored palette, prompt summary, real browser. |
| `tests/carousel-briefing.test.js`, `carousel-briefing-browser.test.js` | EP-26.03 CP-01 to CP-06: library rules, briefing reload, ranking, prompt, skeleton, real browser. |
| `tests/carousel-review.test.js`, `carousel-review-browser.test.js` | EP-26.05 CP-01 to CP-07: text checks, numbers against the profile, contrast with a stubbed DOM, chat prefill, real browser. |
| `tests/fixtures/carousel/*.json` | The MVP example and the two Codificadores de Negocios roteiros. |
