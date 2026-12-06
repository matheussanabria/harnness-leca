---
domain: intelligence
module: video
feature: video-intelligence
summary: Game-aware clip suggestion knowledge: skill, editorial protocols, schemas and the GTA VI profile (pilot).
paths: [knowledge/video-intelligence/**]
keywords: [video, intelligence, cortes, gta, game profile, catalog, skill, protocolo]
updated: 2026-12-05
---
# Video intelligence (knowledge)

| File | Responsibility |
|---|---|
| `knowledge/video-intelligence/SKILL.md` | Skill: activation rules per game and the editorial rules for suggesting clips. |
| `knowledge/video-intelligence/protocols/*.md` | Game-independent protocols: clip detection, editorial scoring (Content Score, P0 to P3), output format and clip validation. |
| `knowledge/video-intelligence/games/game-profile.schema.json` | Contract of a game profile. |
| `knowledge/video-intelligence/games/gta-vi/*.md` | GTA VI profile: trigger catalog (3.1 to 3.15), editorial rules and sources. |
| `knowledge/video-intelligence/schemas/*.json` | Contracts of a clip suggestion (with `category`) and of a catalog trigger. |
