---
domain: backend
module: video
feature: video-tools
summary: Agent tools to adjust a video edit and the human approval of a checked video (EP-27.09).
paths: [ui/server/services/video-tools*.service.js, ui/server/services/video-approval.service.js, tools/video-edit.js, tools/video-approve.js, tests/video-tools.test.js, docs/features/video-ferramentas/**]
keywords: [video, agent tools, video_set_cut, video_write_edit, approval, skill, EP-27]
updated: 2026-11-28
---
# Video tools and approval

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.09 notes).

| File | Responsibility |
|---|---|
| `ui/server/services/video-tools.service.js` | `video_write_edit` and `video_set_cut` with definitions, allow list and captions that follow the cuts. |
| `ui/server/services/video-tools-ranges.service.js` | Pure range math: remove, restore, output time to source time. |
| `ui/server/services/video-approval.service.js` | `video-approval@1` bound to the SHA-256 of the checked file. |
| `tools/video-edit.js` | CLI for agents: `show`, `tool <name> <json or @file>`, `render`. |
| `tools/video-approve.js` | Human-only approval in an interactive terminal. |
| `tests/video-tools.test.js` | CP-01 to CP-06; CP-03 and CP-04 need ffmpeg. |
| `docs/features/video-ferramentas/` | Dossier: BDD and `_status.md`. |
