---
name: video-intelligence
description: Game-aware editorial intelligence for suggesting clips from gameplay transcripts. Use when analysing a recording (transcript with timestamps) to find, score and structure vertical (9:16) and horizontal (16:9) clip candidates. Loads a per-game profile when the game is known.
---

# Video Intelligence

Three separate concepts, so a new game never needs a new skill:

| Concept | Where | Role |
|---|---|---|
| Skill | this file | teaches the agent the procedure |
| Editorial protocol | `protocols/` | how to detect, score and validate candidates (game independent) |
| Game profile | `games/<game>/` | what matters in one game: trigger catalog and editorial rules |

## Activation

| Situation | Behaviour |
|---|---|
| Project is GTA VI | load `games/gta-vi/` |
| Another game with a profile | load `games/<game>/` |
| Game without a profile | generic criteria from `protocols/` only |
| Game not identified | ask, or analyse without assuming the game |

Never load a profile's catalog for a different game.

## Rules

1. Timestamps come from the transcript. Never invent one; if absent write `TIMESTAMP NAO DISPONIVEL`.
2. Separate confirmed (said in the transcript), inferred and needs visual validation.
3. Do not state game facts that are not verified; theories are not evidence (see the profile `SOURCES.md`).
4. One editorial purpose per candidate; no near-identical clips.
5. Publishing or rendering follows the Harness review and approval flow: candidates enter as `pending`.
6. Output follows `schemas/clip-suggestion.schema.json`; the catalog entry goes in `suggestion.category`.

Protocol files: `protocols/clip-detection.md`, `editorial-scoring.md` (Content Score, P0 to P3), `output-format.md` (parts A to E, ids, JSON), `clip-validation.md` (reliability rules, evidence labels).

Status: pilot with GTA VI, protocol text complete. Wiring the profile into `ui/server/services/video-suggest-prompt.service.js` is pending.
