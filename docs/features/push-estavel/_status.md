---
feature: push-estavel
story: us-1796092069835-23752
route: curta
updated: 2026-12-01
---
# push-estavel: push of main no longer blocked by unstable or stale tests

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | | criteria CP-15, CP-10, CP-16 to CP-18 and CP-90 recorded in the project backlog |
| BDD (bdd) | done | | `02-bdd.feature` | CP-15, CP-10 and CP-16 to CP-18 @auto, CP-90 @manual |
| Prototype (prototype) | skipped | Sem elemento visual novo | | engine dots only get tighter below 360 px |
| Modeling (modeling) | skipped | Dispensada na rota curta | | |
| Development (dev) | done | | `../../../ui/public/css/app-shell-modes.css` | plus `motion-timeline-panel.js` (focus kept on repaint), `.githooks/pre-push` and test waits |
| Tests (tests) | done | | `../../../tests/motion-timeline-ui.test.js` | CP-16 test failed before the fix and passed after; full suite on 2026-12-01: 3766 passed, 1 failed (date-bound baseline in `carousel-chrome.test.js`, fixed, 76 carousel tests passed); two test races in `motion-timeline-ui.test.js` fixed (detached key measured, late preview answer), then 64 of 64 runs passed under 8x load; the pre-push run is the final full check |
| Review (review) | done | | | self review of the diff |
| Commit and PR (commit-pr) | done | | | commit, merge and push approved by the user on 2026-12-01 |
