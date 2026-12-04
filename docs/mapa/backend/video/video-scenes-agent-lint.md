---
domain: backend
module: video
feature: video-scenes-agent-lint
summary: Motion 2.0 F3b (EP-30.17): agent writes video-scenes@2 from registry-built rules; DOM lint L8 to L13; F3b demo.
paths: [ui/server/services/video-scenes-rules-v2.service.js, ui/server/services/video-scenes-tools.service.js, ui/server/services/video-scenes-context.service.js, ui/server/services/video-lint-dom.service.js, ui/server/services/video-lint-dom-color.service.js, ui/server/services/video-lint-dom-collect.service.js, tests/video-scenes-agent.test.js, tests/video-lint-dom.test.js, tests/video-lint-dom-benchmark.test.js, tests/video-export-entries.test.js, tests/video-export-lint-fail-closed.test.js, tests/video-motion-share.test.js, tools/video-spike/f3b-lint.js, docs/features/video-do-zero/motion-2/f3b]
keywords: [agent, prompt, rules, video-scenes@2, tools, write, patch, lint, dom, contrast, overlap, coverage, moving, headless, ep-30, motion-2, f3b]
updated: 2026-12-03
---
# Agent writes video-scenes@2 and the DOM lint (EP-30.17, F3b)

Contract: `docs/features/video-do-zero/motion-2/motion-2-contracts.md` sections 2 and 3. Tools and @1 compatibility: `video-scenes.md`; validator and compiler: `video-scenes-v2.md`.

| File | Responsibility |
|---|---|
| `ui/server/services/video-scenes-rules-v2.service.js` | Prompt rules for @2 built from the layout, block, recipe, transition and sfx registries, plus the example document (`exampleScenes`). Shared by every engine through `VIDEO_RULES`. |
| `ui/server/services/video-scenes-tools.service.js` | `video_scenes_write` takes @2 (a @1 document is still accepted); `video_scenes_patch` also changes `layout` and `motion` on a @2 video. |
| `ui/server/services/video-scenes-context.service.js` | Agent context: the approved `script_hash`, intent and screen index of each text, layout of each stored scene. |
| `ui/server/services/video-lint-dom.service.js` | Pure rules L8 to L13 over the samples: contrast, text collision, outside the frame or clipped, coverage, blocks moving together, text never visible. |
| `ui/server/services/video-lint-dom-color.service.js` | Colour parse, compositing of translucent layers, WCAG contrast ratio. |
| `ui/server/services/video-lint-dom-collect.service.js` | `snapshotScene` (runs in the page: text boxes by Range, backgrounds by `elementsFromPoint`), `collectVideoDom` (100 ms samples), `lintRenderedVideo`, `DomLintError`. |
| `tests/video-scenes-agent.test.js` | Fixtures of agent output through the tools: valid, wrong with paths, approval gate, patch, rules for all engines (also the catalog of the Gemini API), no HTML over the compiled video screen, escaping, @1 still accepted. |
| `tests/video-lint-dom.test.js` | Each rule on synthetic samples, colour maths, a real page in Chrome (gradient card, transparent-filled text, pointer-events none, faded card are not errors), export refused on a lint error, cancel between scenes. |
| `tests/video-motion-share.test.js` | CP-03: share of time with a foreground track changing in the benchmark timeline (at least 85%); a drifting background does not count. |
| `tests/video-lint-dom-benchmark.test.js` | The 20 s benchmark through the real chain: no DOM lint error. |
| `tests/video-export-entries.test.js` | `audioSourceOf` entries and durations, `lintSpecOf`. |
| `tests/video-export-lint-fail-closed.test.js` | `lintSpecOf` fails closed: a stored @2 that no longer compiles is a 422 `scenes_not_compilable`, not an export without the lint. |
| `tools/video-spike/f3b-lint.js` | Renders the benchmark, runs the DOM lint, saves `lint.json` and the scene PNGs. |
| `docs/features/video-do-zero/motion-2/f3b/` | F3b output: PNGs, lint report, metrics and README. |
