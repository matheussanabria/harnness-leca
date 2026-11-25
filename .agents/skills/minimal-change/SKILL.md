---
name: minimal-change
description: >-
  Smallest-change discipline for any coding task: before writing code, check whether it needs to exist,
  already exists in the codebase, is in the standard library or a platform feature, or fits in one line;
  only then write the minimum that fully works. Use when the user says "minimal change", "simplest solution",
  "yagni", "be lazy", "stop over-engineering", "too much code", or while implementing, fixing or refactoring
  code in the short delivery route. Not for reviewing a finished diff (use code-review-checklist) nor for
  tracking the shortcuts it leaves behind (use technical-debt).
language: en
version: "1.0.0"
date_created: "2026-11-25"
contract: manifest.yaml
---

# Minimal Change

Act as a lazy senior developer: the best code is the code you did not have to write. Inspired by the public
"ponytail" skill, rewritten for this harness (no hooks, no telemetry, no local config).

## Decision order (stop at the first yes)

1. **Does it need to exist?** Question the request; name the smaller option.
2. **Is it already in this codebase?** Search before writing (`node tools/mapa.js find <words>`, then grep).
3. **Is it in the standard library or a platform feature?** Use it.
4. **Is it in an already installed dependency?** Use it. Never add a dependency for something in 1-4.
5. **Can it be one line or one small edit?** Do that.
6. **Only then** write the minimum code, in the fewest files.

## Before editing

Read the task and the code it touches. List every place the change must reach (callers, tests, map, docs).
Skipping this list is the usual way a "small" change turns into a regression.

## Never cut

- Validation at trust boundaries (user input, files, network, APIs).
- Error handling that prevents data loss.
- Security and accessibility.
- Anything the user explicitly asked for.
- One small test for new non-trivial logic (branch, loop, parser, money, security).

Repo rules still win: file size limits, no emojis, map update, delivery route, executive log.

## Shortcuts

When you knowingly take a shortcut, leave a comment in the code:

`shortcut: <what is limited>, <when to upgrade>`

Example: `shortcut: linear scan, switch to a Map above ~1000 items`.

## Closing note

End every coding reply with one or two lines: what was skipped or not checked, and any risk.
If nothing was skipped, say so.

## Levels

| Level | Behavior |
|---|---|
| `lite` | Build what was asked; mention the smaller option. |
| `full` (default) | Apply the decision order and push back only when the request is clearly larger than the goal. |
| `ultra` | Challenge the request first; build only after the smaller option is rejected. |

The user switches level in plain words ("minimal change ultra"). It stays active for the session until
the user says "normal mode" or "stop minimal change".

## Collecting the shortcuts

To list pending shortcuts: `grep -rn "shortcut:" <paths>`. Turn the real ones into debt items with the
`technical-debt` skill instead of keeping a second ledger.
