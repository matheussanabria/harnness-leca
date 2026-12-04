---
domain: backend
module: video
feature: video-recipes
summary: Motion 2.0 F3a (EP-30.17): recipes, motion grammar and layout templates of video-scenes@2.
paths: [ui/server/services/video-recipes, ui/server/services/video-layouts, tests/video-recipes.test.js]
keywords: [recipe, recipes, grammar, motion, entry, emphasis, action, transition, whip-pan, flash-cut, punch-zoom, scroll, camera, layout, template, slot, art, blobs, dots, grid, type, wrap, ep-30, motion-2, f3]
updated: 2026-12-03
---
# Recipes, grammar and templates (EP-30.17, F3a)

| File | Responsibility |
|---|---|
| `ui/server/services/video-recipes/index.js` | Catalogue, defaults per intent, `expand`, `apply`, `resolvePrimary`. |
| `ui/server/services/video-recipes/timeline.js` | Builder with one track per target, the 3 curves, `stairs`. |
| `ui/server/services/video-recipes/entry.js` | Entry recipes (fade-up, pop-overshoot, mask-up, stagger-up, tracking-in...). |
| `ui/server/services/video-recipes/emphasis.js` | scale-emphasis, color-highlight, glow, glow-pulse, blink. |
| `ui/server/services/video-recipes/action.js` | Beats of the blocks (count-up, bar-to, type-chars, cursor-click, toggle-flip, stamp-drop...). |
| `ui/server/services/video-recipes/scene.js` | Scene roots, transitions, camera, parallax, grid scroll. |
| `ui/server/services/video-recipes/grammar.js` | Entry schedule, waiting moments, emphasis time, secondary amplitude. |
| `ui/server/services/video-layouts/index.js` | Registry of templates for the validator and compiler. |
| `ui/server/services/video-layouts/templates.js` | Template data: slots, type ranges, background art. |
| `ui/server/services/video-layouts/flow.js` | Text zone and slot stacking, overflow. |
| `ui/server/services/video-layouts/type.js` | Estimated glyph widths, size fit, line wrap, text boxes. |
| `ui/server/services/video-layouts/art.js` | Dots, grid, diagonals, rings, rays and blobs from the palette. |
| `tests/video-recipes.test.js` | Each recipe, builder, grammar, transitions, templates. |
