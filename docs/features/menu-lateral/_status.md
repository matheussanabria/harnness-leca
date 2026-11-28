---
feature: menu-lateral
story: menu-lateral (EP-22, sem id no índice)
route: completa
updated: 2026-11-28
---
# menu-lateral: menus in a collapsible side bar (EP-22)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `01-historia-rascunho.md` | approved by the user on 2026-11-28 with the recommendations |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-16 @auto, CP-17 and CP-18 @manual |
| Prototype (prototype) | done | | `03-prototype.md` | screens approved by the user on 2026-11-28; differences listed for review; screenshots in `evidence/` |
| Modeling (modeling) | skipped | Sem API, formato de arquivo ou evento novo | | markup opt-in described in `docs/mapa/frontend/web/side-menu.md` |
| Development (dev) | done | | `ui/public/js/shared/app-shell.js` | eight pages migrated; the Office keeps its header |
| Tests (tests) | open | | `tests/app-shell.test.js` | unit and Chrome (`app-shell-pages-browser.test.js`, `app-shell-menu-browser.test.js`). Full suite on 2026-11-28: 3546 of 3554 pass, 3 fail, 5 skipped; the failures were handled, but the rerun was stopped by low system memory. CP-17 and CP-18 open |
| Review (review) | open | | | self review of the diff and screenshots only; independent review and real browser check pending |
| Commit and PR (commit-pr) | open | | | not committed: the git safety hook judged the session directory (main), not the worktree branch |
