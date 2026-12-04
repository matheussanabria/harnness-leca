---
feature: chat-dictation
story: melhoria "botao de gravar audio para digitar texto" (lista de melhorias do Harness, 2026-12-04)
route: completa
updated: 2026-12-04
---
# chat-dictation: dictate into the chat composer

Decisions (user, 2026-12-04): browser speech recognition (Web Speech API, pt-BR; audio goes to the browser's speech service, so it is not offline); a new dictation button next to Send, the existing attach-audio button stays.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start | done | | `_status.md` | worktree `.claude/worktrees/feat-chat-dictation`, branch `feat/chat-dictation` (from `fix/chat-resume-title`) |
| BDD | done | | `02-bdd.feature` | CP-01 to CP-03 automatic, CP-04 to CP-06 manual in the browser |
| Dev | done | | `ui/public/js/modules/chat-dictation.js` | main, Studio and mini composers |
| Tests | partial | CP-04 to CP-06 need Chrome with a microphone | `tests/chat-dictation.test.js` | user to validate |
| Review / merge | open | waits for the user's validation | | |
