# Routing by tier (who executes what)

Before delegating or starting a step, ask the matrix instead of defaulting to the strongest model:

```
node tools/route.js "<task description>"      # tier, executor, limit, fallback
node tools/route.js --table                   # whole matrix
node tools/route.js --check                   # validate after editing
```

Source of truth: `tools/lib/routing/routing-matrix.json`. Tiers map to models in its `tiers` block only.

| Tier | Use for | Model |
|---|---|---|
| T0 | Commands, scripts, map lookups | none (run directly) |
| T1 | Docs, diagrams, tests for a known contract, research, mechanical loops | Haiku or free OpenCode models |
| T2 | Surgical edits, large implementations, refactors, bug root cause, reviews | Sonnet |
| T3 | Plans, ADRs, backlog decomposition, architecture | Opus |

## Rules
- The main session (expensive) keeps planning, decisions and verification; it does not run scripts that a T0 call can run.
- Respect each entry's `limit`. When a delegated run fails or returns no usable table, move to its `fallback` tier once, then read the code in session.
- When a model fails on a real task, edit its entry (executor, tier or limit) and run `--check`; record the finding with `node tools/memory.js save` (type reference).
- Surgical work (up to 3 files or 200 lines, or needing loaded context) stays in the current session.
