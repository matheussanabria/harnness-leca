---
feature: hermetic-tests
story: none
route: curta
updated: 2026-11-27
---
# hermetic-tests: test suite independent of the machine, validator that never leaks a browser

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | skipped | Correção de testes, sem história no backlog | | acceptance criteria are the BDD scenarios |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03, all @auto |
| Prototype (prototype) | skipped | Sem elemento visual novo | | |
| Modeling (modeling) | skipped | Dispensada na rota curta | | |
| Development (dev) | done | | `tools/lib/canvas-probe/mermaid-validator.js` | one code file; three test files |
| Tests (tests) | done | | `tests/diagram-probe-browser.test.js` | CP-01 there, CP-02 in ui-dev-guard, CP-03 in opencode-detect |
| Review (review) | done | | | self-review of the diff; the product code is unchanged except the validator's cleanup; full suite 3398 of 3439 with 40 browser tests skipped (no build in the worktree) and one timing test of EP-22.02 failing under load only (passes 3 of 3 alone) |
| Commit and PR (commit-pr) | done | | | merged into main on 2026-11-27 with the user's authorization |
