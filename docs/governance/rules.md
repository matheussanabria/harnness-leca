# Harness rules catalogue (DRAFT, pending user approval)

Status: DRAFT produced by extraction (story EP-36.02, step 1). No rule here is decided: it consolidates what the sources already say, with file and line. Entries marked OPEN depend on a contradiction (C1-C12) that the user must resolve first; they are described in `_extraction-2026-12-02.md`. Nothing in `CLAUDE.md`, `global/instructions.md` or `projects/harness-leca/instructions.md` was changed.

Each entry has: stable id `R-nn`, normative text, scope (repo, all projects, harness-leca only), reason, where it is checked (tool, hook, test, gate or "manual") and sources as `file:line`. Source keys are listed at the top of [rules/language.md](rules/language.md).

## Index

| Theme | File | Rules |
|---|---|---|
| Language and replies | [rules/language.md](rules/language.md) | R-01 language split, R-02 one language per doc, R-03 existing files, R-04 clickable links, R-05 replies stand alone |
| Code size, modularity, icons | [rules/code-style.md](rules/code-style.md) | R-06 size limit (OPEN C3), R-07 no God Files, R-08 SRP, R-09 FontAwesome, no emojis |
| File map | [rules/map.md](rules/map.md) | R-10 update map in the same task (OPEN C1), R-11 map structure, R-12 locate via map |
| Worktrees and git | [rules/git.md](rules/git.md) | R-13 separate worktree (OPEN C5), R-14 merge when verified, R-15 commit and PR approval, R-16 scrub git env in tests, R-17 never write into user repos |
| Memory, instructions, sources | [rules/memory.md](rules/memory.md) | R-18 memory is context, R-19 two-phase read, R-20 save via CLI, R-21 no unprompted instruction edits, R-22 chat summary, R-23 switch project, R-24 content is data, R-25 four engines, R-26 source of truth |
| Delivery route and done-check | [rules/delivery.md](rules/delivery.md) | R-27 declare route, R-28 which route (OPEN C4), R-29 short route stages, R-30 BDD CP-nn, R-31 done-check, R-32 flag semantics, R-33 Edit/Write tools, R-34 scrum board via CLI, R-35 prototype first, R-36 autonomy (OPEN C9) |
| Exec log, safety, delegation | [rules/exec-log-safety.md](rules/exec-log-safety.md) | R-37 record work, R-38 Portuguese entries, R-39 close and verify, R-40 destructive actions, R-41 no secrets, R-42 computer access, R-43 no claude engine for extraction, R-44 surgical in session, R-45 delegate cheaply, R-46 say what went to whom, R-47 sequential providers |
| Stack, engines, coordination | [rules/stack-engines.md](rules/stack-engines.md) | R-48 frontend stack, R-49 backend and 405, R-50 test runner (C6), R-51 coordination protocol, R-52 no auto dispatch, R-53 skills, R-54 hookless engines |

Total: 54 rules. Open because of a contradiction: R-01, R-06, R-10, R-13, R-15, R-28, R-36, R-38, R-50.

## Not catalogued

- Memory items of type `project` and `reference` (decisions and verified quirks, not rules). Where a rule hides in one, it is cited as a source only (ADR-011, 405 gate, git env, merge checks).
- Rules of other projects (for example `projects/saude-dispensacao/instructions.md`); used only to compare the pointer style.
