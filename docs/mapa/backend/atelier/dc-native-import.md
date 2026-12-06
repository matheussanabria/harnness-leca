---
domain: backend
module: atelier
feature: dc-native-import
summary: Converts a DC prototype into a native Atelier prototype (data-pid screens, px-pid classes, goto navigation).
paths: [ui/server/services/dc-native/*, tools/dc-to-native.js, tests/dc-native-import.test.js, docs/features/dc-para-nativo/*]
keywords: [dc, native, import, converter, data-pid, px-pid, goto, playwright, proto.css, head.html]
updated: 2026-12-06
---
# DC to native importer

Run: `node tools/dc-to-native.js <project> <source-proto-id> <target-proto-id> [--title] [--force] [--drop "<selector>"]`. The source is never changed; `HARNESS_PROJECTS_DIR` points at the projects folder when run from a worktree.

| File | Responsibility |
|---|---|
| `ui/server/services/dc-native/dc-native-template-prep.js` | Marks `onClick="{{ nav.x }}"` with `data-dc-nav="x"` before render (the DC runtime drops handlers from the DOM). |
| `ui/server/services/dc-native/dc-native-page-extract.js` | Runs inside the rendered page: drops prototype chrome, runtime wrappers and scripts, turns video into a poster block, maps navigation (marked or by label) to `data-action="goto:<id>"`, assigns continuous `p-N` pids, lifts inline styles. |
| `ui/server/services/dc-native/dc-native-capture.service.js` | Renders each DC screen in a real browser (offline, runtime served from `ui/public`) and calls the extractor. |
| `ui/server/services/dc-native/dc-native-css.js` | Bakes helmet `[style*=...]` rules into element rules, folds `all: unset` longhands, splits declarations outside `()`/quotes, moves big data URIs to `--asset-n`. |
| `ui/server/services/dc-native/dc-native-build.service.js` | Pure: builds `proto.json`, `screens/*.html`, `styles/proto.css` (helmet CSS plus `.px-<pid>` rules), `head.html` (fonts and image variables) and `MAPA.md`, with the report. |
| `ui/server/services/dc-native/dc-native-import.service.js` | Orchestrates: validates source (`metadata.runtime = dc`) and target id, refuses an existing target without `--force`, writes files. |
| `tools/dc-to-native.js` | CLI over the importer, prints the JSON report. |
| `tests/dc-native-import.test.js` | CP-01 to CP-09 and build checks; DOM tests skip when no browser is installed. |

Limits: static snapshot of the default state; stateful interactions (filters, sort, tabs, modals) and labels without a screen (FIPE, Contato) are listed as not converted; video becomes poster.
