---
feature: site-nativo-upload
route: completa
updated: 2026-12-06
---
# site-nativo-upload: folder of a static site to native prototype

Builds on dc-para-nativo and dc-nativo-upload (same extractor and builder). Branch `feat/site-estatico-nativo`, worktree `.claude/worktrees/site-nativo`.

## Modeling
- Client: folder button (`webkitdirectory`) in the catalog header; sends JSON `{ folder, files: [{ path, data }] }`.
- Server: validates, writes a throwaway folder, serves it on 127.0.0.1, finds screens by clicking internal controls from a fresh page, captures with the DC extractor (`rootSelector: "body"`), inlines local urls as data URIs, writes `<folder>-nativo`.
- Not carried: scripts. Screens are static; `<img>` becomes a background box.
- Limits: 24 screens, 70 clicks, 150 s, 3 screens per route group, 16 MB of files.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start | done | | `_status.md` | |
| BDD | done | | `02-bdd.feature` | CP-16 to CP-20 automatic, CP-21 manual |
| Dev | done | | `ui/server/services/site-native/*` | |
| Tests | done | | `tests/site-native-import.test.js` | 6 tests |
| Review | open | | | |
| Commit and PR | open | | | waits for user approval |
