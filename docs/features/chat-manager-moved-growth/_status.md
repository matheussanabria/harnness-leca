---
feature: chat-manager-moved-growth
story: US-1795804513705-75714
route: curta
updated: 2026-11-27
---
# chat-manager-moved-growth: a moved chat keeps receiving new turns

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | defect found in the chat manager delivery (L-0222) |
| Story (story) | done | | | criteria saved on the story |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03 |
| Prototype (prototype) | skipped | Sem elemento visual novo | | |
| Modeling (modeling) | skipped | Dispensada na rota curta | | |
| Development (dev) | done | | `../../../tools/lib/chat-store.js` | writeChat follows the tombstones to the destination |
| Tests (tests) | done | | `../../../tests/chat-manager.test.js` | one test per scenario |
| Review (review) | done | | | self-review of the diff: the trail is validated by slug, loops and missing projects write nothing, other sessions are protected by the identity check |
| Commit and PR (commit-pr) | done | | | approved by the user on 2026-11-27 |
