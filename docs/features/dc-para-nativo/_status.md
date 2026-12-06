---
feature: dc-para-nativo
story: US-1796578552885-71142
route: completa
updated: 2026-12-06
---
# dc-para-nativo: Importador de prototipo DC para prototipo nativo

Started 2026-12-06. Alternative to editing DC in place (worktree atelie-dc-edit, another chat): this one converts a DC prototype into native Atelier files once, so every Atelier feature (select, style, traceability, motion) works unchanged.

## Modeling
- Render each DC screen in a real browser (Playwright, same launcher as the layout sensor), after marking navigation handlers in the template (`onClick={{ nav.x }}` gets `data-dc-nav="x"`).
- In-page extraction: drop prototype chrome, unwrap `sc-host`/`sc-interp`, strip `data-dc-*`, assign `p-N` pids, lift inline styles, serialize.
- Node side: bake helmet `[style*=...]` rules into element rules, split large data URIs into `--asset-n` variables, write `proto.json` (native, no `runtime: dc`), `screens/*.html`, `styles/proto.css`, `head.html`.
- Limits (reported): static snapshot of the default state; interactions with state (filters, sort, tabs, modals) are not converted; video becomes poster (sandbox allows only `data:` media and 500 KB per screen file).

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/dc-para-nativo`, branch `feat/dc-para-nativo` |
| Story (story) | done | | US-1796578552885-71142 | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 automatic, CP-10 manual |
| Prototype (prototype) | skipped | No new UI: developer tool, output is the existing Atelier format | | |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/dc-native/`, `tools/dc-to-native.js` | |
| Tests (tests) | done | | `tests/dc-native-import.test.js` | 12 tests; CP-10 checked through traceability on the imported Home |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | waits for user approval |
