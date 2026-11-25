---
domain: frontend
module: canvas
feature: canvas-carousel-core
summary: Pure carousel core (EP-26): model, render, commands, brand, briefing, review, covers, results, chat, export.
paths: [ui/web/src/features/carousel/*.ts, ui/web/src/features/carousel/library/*.ts]
keywords: [carrossel, carousel, core, normalize, sanitize, render, brand, briefing, review, covers, ganchos, resultados, metricas, chat, export, zip]
updated: 2026-11-25
---
# Carousel core (stories 26.01 to 26.06)

No DOM and no fetch except the API clients and the PNG export; everything else is pure and tested through Node type stripping. The island that uses it is mapped in `canvas-carousel-island.md`.

| File | Responsibility |
|---|---|
| `ui/web/src/features/carousel/types.ts` | Carousel, meta, slide and block types. |
| `ui/web/src/features/carousel/templates.ts` | The templates (id, name, highlight, cover tone, light and dark backgrounds), the five formats with their drawing size, and the named destinations (Post, Reels, TikTok, Thumbnail, Video) with their export size. |
| `ui/web/src/features/carousel/sanitize.ts` | DOM-free inline HTML sanitizer (output rebuilt from a whitelist), markdown-ish roteiro to HTML, HTML to text. |
| `ui/web/src/features/carousel/normalize.ts` | Any input (MVP JSON, chat, stored, plain text with `---`) to a valid carousel; stored documents are only sanitized. |
| `ui/web/src/features/carousel/render.ts` | Slide markup ported from the MVP `montarSlide` (theme, highlight, footer), shared by screen and export. |
| `ui/web/src/features/carousel/commands.ts` | Pure edits: add, duplicate, remove, move, meta, template, field, size, alignment, replace slides. |
| `ui/web/src/features/carousel/chatBridge.ts` | Roteiro JSON published to the chat and `applyCarouselBlocks` (`slides` keeps the brand, `replace` takes all). |
| `ui/web/src/features/carousel/api.ts` | Canvas client for kind `carousel` plus asset upload, asset URLs and `loadAll` (the project's carousels, for the results comparison). |
| `ui/web/src/features/carousel/exportPng.ts` | Lazy html-to-image, slide fonts injected once and inlined as data URLs for the PNG. |
| `ui/web/src/features/carousel/zip.ts` | Stored (no compression) ZIP writer with CRC-32. |
| `ui/web/src/features/carousel/brand.ts` | Brand kit (EP-26.02): WCAG contrast maths, palette from the profile colours with text at 4.5:1 or more, local font match, `applyBrand`, stored palette check, and the brand options of the profile (main plus variations, EP-26.12). |
| `ui/web/src/features/carousel/profileApi.ts`, `profilePrompt.ts` | Business-profile client and the short profile summary (placeholders left out, 1200 chars) sent to the chat with the roteiro. |
| `ui/web/src/features/carousel/briefing.ts` | Briefing (EP-26.03) in `meta.briefing`: known ids only, structures ranked by stage and awareness, short prompt with only the chosen pieces, slide skeleton. |
| `ui/web/src/features/carousel/library/structures.ts` | The 11 narrative structures: role, slide type, layout and writer guide per slide, stages, awareness levels and CTAs. |
| `ui/web/src/features/carousel/library/funnel.ts` | Funnel stages with triggers, Schwartz awareness levels, angles with fill-in hooks, CTA types and the ethics line (from the sales guide). |
| `ui/web/src/features/carousel/review.ts` | Automatic review (EP-26.05): lengths, one idea, CTA count and place, numbers missing from the profile, urgency, emoji, small type, briefing fit; review prompt for the chat. |
| `ui/web/src/features/carousel/language.ts` | Language checks of the review (EP-26.13): accent on standalone question words, acronym plurals, long sentences, CTA with several asks, jargon without explanation on first use. |
| `ui/web/src/features/carousel/reviewContrast.ts` | Contrast part of the review, measured on the painted slides (markers included, image slides skipped). |
| `ui/web/src/features/carousel/covers.ts` | Hook variations of the cover (EP-26.06): stored variants (max five), add from the chat or the angle templates, use (swaps with the cover, which goes back to the list), remove, chat request. |
| `ui/web/src/features/carousel/results.ts` | Results per carousel (EP-26.08): stored publications (max 20), draft from the cover and briefing, weighted rates, small-sample flag, comparison by angle or structure. |
| `ui/web/src/features/carousel/chrome.ts` | Slide chrome (EP-26.10): three top and three bottom slots, progress (dots, bar, segments), page format, swipe texts; per-slide hidden parts and body order. Default equals the MVP markup. |
| `ui/web/src/features/carousel/layers.ts` | Layers of a slide (EP-26.14): per-layer locks, drag reorder, move with arrows (lock-aware), and the extra elements (paging, CTA, @, text, code, loading bar) with their commands and normalizers. |
| `ui/web/src/features/carousel/elements.ts` | Markup of the extra elements, escaped plain text, drawn after the body parts. |
| `ui/web/src/features/carousel/slide-tree.ts` | Adapter from a slide to the generic inspector groups (Slide and Elementos) and the selector that points a layer out on the painted slide. |
