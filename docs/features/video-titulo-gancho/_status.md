---
feature: video-titulo-gancho
story: EP-35.04
route: completa
updated: 2026-12-02
---
# video-titulo-gancho: hook title of each suggested clip

Started on 2026-12-02 in parallel with the merge of EP-35.05, at the user's request. Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.04-titulo-gancho.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03, all automatic |
| Prototype (prototype) | done | Opened on 2026-12-02 for the panel badge (`Conferir titulo`) and the pull back of EP-35.03 | `03-prototype.html` | Awaiting the person approval; the panel does not show the flag until then |
| Modeling (modeling) | skipped | Small pure functions over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-suggest-titles.service.js`, `global/video-title-examples.json` | |
| Tests (tests) | done | | `tests/video-suggest-titles.test.js` | 6 new pass; full suite 3777 pass, 2 fail under load (menu CP-06, browser-interactive CP-04) and both pass alone |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | done | | commit 07f4b9b on `feat/ep-35-04-titulo-gancho` | Merged into main on 2026-12-02 with the person approval |

## Decisions
- The title already existed (`titulo` in the answer, 80 characters). This story adds the rule, the examples and the check, no new field for the title itself.
- Examples live in `global/video-title-examples.json` (the three titles the person wrote on 2026-12-02), at most five used. They are the person's own text and are sent to the engine inside the prompt, like the transcription text.
- RF3 needed no change: the title is already what names the output folder (`folderFor` in `video-batch.service.js`); the test pins it.
- `titleCheck` is `ok` or `revisar` and is stored in the suggestion. It compares the first five letters of each capitalised word with the speech of the chunk, so a Title Case word that the speech does not say is flagged by mistake; it is advisory and never rewrites the title.
- The same check is the one EP-35.02 reuses for entities.
