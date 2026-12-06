# Rules: delivery route and done-check (DRAFT, pending user approval)

Source keys: see [language.md](language.md).

### R-27 Declare the route first
- Rule: Every code change starts by declaring the route in the first reply, before coding: short or complete.
- Scope: harness-leca (CL, PI, RC). Reason: not stated. Checked: manual (no gate on the declaration).
- Sources: CL:27; PI:11; RC:3; M-p/delivery-workflow-prototype-subagents:10.

### R-28 Which route
- Rule: Short route only if ALL hold: up to 3 code files, no new screen, no contract change (API, file format, event). Otherwise the complete route (`feature-delivery`). Urgent production defect uses `hotfix`.
- Scope: harness-leca. Reason: not stated. Checked: manual. Status: OPEN, see C4 (RC excludes tests and docs from the 3 files; CL and PI do not say so; CL and PI omit `hotfix`).
- Sources: RC:9-14; CL:27; PI:11.

### R-29 Short route stages
- Rule: Stages: start (dossier), story (mandatory, acceptance criteria via `story update`), BDD (mandatory), prototype (only with a new visual element; otherwise waived with reason "Sem elemento visual novo"), modeling (waived, reason "Dispensada na rota curta"), development (own worktree and branch), tests (one per `@auto` scenario), review (diff, `code-review-checklist`), commit and PR (with user approval). A waived stage without a recorded reason counts as open. New visual element = anything the user newly sees (highlight, icon, state, screen); it needs an approved prototype.
- Scope: harness-leca. Reason: not stated. Checked: tools/lib/scrum-cli/done-check-stages.js reads the dossier stage table.
- Sources: RC:16-32.

### R-30 BDD scenarios and regression protection
- Rule: Each scenario has an id `CP-nn` and a tag `@auto` or `@manual`. The `@auto` id is in the title of a test in `tests/*.test.js` (e.g. `test("CP-04: ...")`).
- Scope: harness-leca. Reason: a future change that breaks a scenario breaks its test in `npm test` (RC:39). Checked: tests/bdd-traceability.test.js.
- Sources: RC:34-39; CL:27; PI:11.

### R-31 Done-check before saying a story is delivered
- Rule: Before saying a story is delivered, run `node tools/scrum.js story done-check <id> --tests ... --lint ... --browser ... --map ... --commit ...` and report every open item (done, or open with a reason); never bury gaps in the closing prose. The gate reads the dossier (`_status.md`, `story:`); without a dossier declare `--stages na:<reason>` and list skipped stages.
- Scope: harness-leca. Reason: a story once ended with loose ends mentioned only at the end (M-p/definition-of-done:10). Checked: tools/scrum.js done-check (exit 3 while items are open); running it is manual.
- Sources: CL:27; PI:12; RC:41-49; M-p/definition-of-done-story-delivery:10.

### R-32 Done-check flag semantics
- Rule: The gate trusts declared flags; `na:<reason>` counts as done, so never use it for work merely not done (use `awaiting-user` or leave open). Pass `--project harness-leca` explicitly. Items: tests, lint (or na), UI in a real browser (or na), acceptance criteria on the story, map and docs updated, commit or `awaiting-user`.
- Scope: harness-leca. Reason: the active project can change between chats (M-p/definition-of-done:10). Checked: manual; the tool does not verify flags (RC:49).
- Sources: M-p/definition-of-done-story-delivery:10; RC:49.

### R-33 Edit files with Edit/Write tools
- Rule: Edit files with the Edit/Write tools, not with ad hoc `python3` scripts.
- Scope: harness-leca. Reason: not stated. Checked: manual.
- Sources: M-p/definition-of-done-story-delivery:10.

### R-34 Scrum board only through the CLI
- Rule: Never hand-edit `scrum.json`; use `node tools/scrum.js story update <id> --actor agent:<engine>:<run> --json '...'`. Agents cannot move a story to `ready`, `pronto-para-deploy` or `concluido`.
- Scope: harness-leca. Reason: not stated. Checked: tools/lib/scrum-cli/guard.js:5 (human-only lanes `pronto-para-deploy`, `concluido`).
- Sources: M-p/definition-of-done-story-delivery:10.

### R-35 Approved prototype before UI code
- Rule: Follow the delivery workflow; for any screen, an approved prototype exists before UI code. With a new visual element the prototype is mandatory and needs approval.
- Scope: harness-leca. Reason: keep quality gates (M-p/delivery-workflow-prototype-subagents:10). Checked: manual (prototype gates G10-G13 are described in docs/architecture/04-validation-and-gates.md; not verified here).
- Sources: M-p/delivery-workflow-prototype-subagents:10; RC:31-32.

### R-36 Autonomy to follow recommended next steps
- Rule: Proceed with the recommended next story without asking, still in a worktree and tested; keep each story's evidence section and merge commit message accurate because `tools/exec-report.js` builds the executive report from them. Destructive actions still need an explicit yes.
- Scope: harness-leca (user grant of 2026-11-22). Reason: autonomy is useful only if the result is easy to review (M-p/autonomy-with-executive-report:12). Checked: manual. Status: OPEN, see C9 ("merged and pushed" vs R-15).
- Sources: M-p/autonomy-with-executive-report:10-14.
