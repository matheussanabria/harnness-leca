# Prototype: the Carrossel MVP

The user approved the standalone Carrossel MVP as the prototype of this story (2026-11-24).

- Source: the `carrossel-mvp` folder (static page: `index.html`, `app.js`, `templates.css`, `templates.js`, `schema/carrossel.schema.json`).
- Visual reference: the PNGs the MVP exported for the two Codificadores de Negocios carousels (2160 x 2880). The JSON of both is kept as test fixtures in `tests/fixtures/carousel/`.
- Slide markup and the six templates are ported as they are (`ui/web/src/features/carousel/render.ts`, `ui/web/src/islands/canvas-carousel/slides.css`), so the same JSON gives the same slide.
- What changes in the Harness: the editor chrome uses the shell colours and lives in the Canvas workspace (catalog, chat, editor); storage is the Canvas store, not localStorage; background images are Canvas assets, not data URLs.
