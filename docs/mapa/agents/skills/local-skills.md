---
domain: agents
module: skills
feature: local-skills
summary: Local skills under .agents/skills used by the harness.
paths: [.agents/skills/preparar-chat-sincronizacao/**, .agents/skills/harness-intelligence/**, .agents/skills/minimal-change/**, .agents/skills/video-editor/**]
keywords: [skill, sync, chat, intelligence, dai, minimal-change, yagni, shortcut]
updated: 2026-11-25
---
# Local skills

| File | Responsibility |
|---|---|
| `.agents/skills/preparar-chat-sincronizacao/` | Prepares a conversation as a reviewable preview of project, group, context, decisions and pending items before sync. |
| `.agents/skills/minimal-change/` | Smallest-change discipline for coding tasks (decision order, never-cut list, `shortcut:` comments, closing note); own rewrite of the public "ponytail" idea, no hooks. |
| `.agents/skills/video-editor/` | Chat procedure to transcribe, cut, caption, render and check a recorded video; approval stays with the person (EP-27.09). |
| `.agents/skills/harness-intelligence/` | DAI skill (contract v2) driving phases F0 to F7 of Intelligence & Automation; mirror of `../dai/skills/orquestracao/harness-intelligence/`. |
