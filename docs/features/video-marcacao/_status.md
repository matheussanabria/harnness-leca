---
feature: video-marcacao
story: EP-28.04
route: completa
updated: 2026-11-30
---
# video-marcacao: Manual marking of clips on the screen

Started on 2026-11-30. The user reordered EP-28 after the EP-28.10 spike: no suggestion mode found viral clips in a real gameplay live, so manual marking (28.04) and batch clips (28.05) come before the automatic suggestion (28.03). The suggestion becomes a helper later.

## Context for the prototype
- Real input: a 1 h 59 min gameplay live, 6811 words, 859 sentences (`trabalho/indice.json`), about 57 words per minute; long stretches without speech.
- Output of a mark: one clip of 15 s to 30 min (output limit `HARNESS_VIDEO_MAX_DURATION_S`) with a destination of EP-28.01 (Reels, TikTok, Shorts, YouTube), an editable title and a preview of the stretch.
- Marks snap to word edges with an adjustable margin; a mark in a stretch without speech keeps the player time.
- The list must later also hold suggested candidates (28.03), so each item has a source: manual or suggested.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-04-marcacao`, branch `feat/ep28-04-marcacao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.04-marcacao-manual.md` | |
| BDD (bdd) | open | | | written after the prototype is approved, when the interaction is fixed |
| Prototype (prototype) | open | | `03-prototype.html` | waiting for approval |
| Modeling (modeling) | open | | | |
| Development (dev) | open | | | |
| Tests (tests) | open | | | |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
