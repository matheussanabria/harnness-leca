---
domain: frontend
module: design
feature: motion-preview-fit
summary: Fits a fixed-size timeline stage (vertical video) inside the Atelier preview.
paths: [ui/public/js/modules/prototype-motion-fit.js, tests/prototype-motion-fit.test.js]
keywords: [preview, scale, video, 9:16, motion, scrollbar]
updated: 2026-12-04
---
# Motion preview fit

| File | Responsibility |
|---|---|
| `ui/public/js/modules/prototype-motion-fit.js` | Scales a screen with a fixed stage size to fit the preview area; restores the viewport width when the screen has no timeline. Called by `prototype-motion-player.js`. |
| `tests/prototype-motion-fit.test.js` | Scale calculation. |
