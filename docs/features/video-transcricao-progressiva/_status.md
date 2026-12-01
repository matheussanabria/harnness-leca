---
feature: video-transcricao-progressiva
story: EP-28.11
route: completa
updated: 2026-12-01
---
# video-transcricao-progressiva: Mark clips while the transcription runs

Started on 2026-11-30. A 9 h live takes hours to transcribe (EP-28.07), and today clips can only be marked after the job ends.

## Modeling
- **Transcript view** `ui/server/services/video-transcribe-progress.service.js`, `readTranscriptView(dir)`: the final `trabalho/transcricao.json` when it exists, else the finished windows of `trabalho/transcricao.partial.jsonl` as `{ language, words, partial: true, transcribedUntilMs }`; 404 `no_transcription` before the first window. It reads files only, so it works during the job and after a failure or interruption.
- **Finished windows**: `readFinished(file)` in `video-transcribe-resume.service.js`, shared with the resume. Everything before the last `window` line; a line still being written ends the read.
- **Routes**: `GET .../video/:id/words` and `GET .../video/:id/overview` use the view and add `partial` and `transcribedUntilMs`. Without `partial` both answer as before.
- **Final only**: captions, batch, suggestions and word correction keep reading `readWords`.
- **Overview cache**: the partial key is the limit, not the growing file; the loudness is reused while the WAV is the same.
- **No parallel transcription** (story section 5).
- **Panel** (prototype approved as is on 2026-12-01): `useTranscriptText` reads the overview every 5 s while the job runs and the words only when the limit moved; the person enters marking by hand ("Marcar recortes agora") and the same screen stays mounted when the job ends. A mark past the limit does not snap to words. Suggestions, batch and "Cortes e legenda" are locked until the end.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-11-progressiva`, branch `feat/ep28-11-transcricao-progressiva` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.11-transcricao-progressiva.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-07 automatic, CP-08 manual |
| Prototype (prototype) | done | | `03-prototype.html` | 7 states, no overflow at 320 px; approved by the user as is on 2026-12-01 |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/video-transcribe-progress.service.js`, `ui/web/src/features/video/partial-model.ts`, `ui/web/src/islands/video/PartialStatus.tsx` | server and panel |
| Tests (tests) | pending | | `tests/video-transcribe-progress*.test.js` | CP-01 to CP-07 automatic on the server, CP-02 to CP-04 also on screen in a browser (job state faked); manual CP-08 open with the user |
| Review (review) | done | | | self-review of the diff; fixed the default view of a recording transcribed in the same session |
| Commit and PR (commit-pr) | done | | | commit e58a0ec; merge into main authorized by the user on 2026-12-01; manual CP-08 still open |
