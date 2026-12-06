# Rules: worktrees and git (DRAFT, pending user approval)

Source keys: see [language.md](language.md).

### R-13 Code changes in a separate worktree
- Rule: Do all code changes in a separate git worktree on its own branch (e.g. `git worktree add .claude/worktrees/<slug> -b <branch>`), never in the main checkout used by the user's dev server and chat. Exception: rule, memory or docs files the user explicitly asks to change in the main checkout.
- Scope: all projects (GI); the generated Codex block repeats it without the exception (EC:49); RC:25 requires it only for the development stage of the short route. Reason: editing in the main checkout restarts the server and drops the live connection (GI:10).
- Checked: external DAI git-workflow-safety hook blocks commits on main (per the reference memory main-branch-workflow-and-windows-worktrees; the hook is not in this repo, .claude/settings.json registers only load-project.ps1). Status: OPEN, see C5.
- Sources: GI:10; EC:49; RC:25.

### R-14 Merge only when verified; ask before removing a worktree
- Rule: Merge back or open a PR only when the work is verified; ask before removing a worktree.
- Scope: all projects. Reason: not stated. Checked: manual.
- Sources: GI:10; M-p/autonomy-with-executive-report:14 (removing worktrees needs an explicit yes).

### R-15 Commit and PR need user approval
- Rule: The commit and PR stage of the delivery route happens with the user's approval; when a hook blocks commits from the session, report the commit as `awaiting-user`.
- Scope: harness-leca. Reason: not stated. Checked: done-check `--commit <sha|awaiting-user>`; the git safety hook. Status: OPEN, see C9 (the autonomy memory says "merged and pushed").
- Sources: RC:28; M-p/definition-of-done-story-delivery:10.

### R-16 Tests that run git scrub the git environment
- Rule: Tests that create git repositories must scrub `GIT_DIR` and `GIT_INDEX_FILE` (use `envLimpo()` or tests/helpers/git-sandbox).
- Scope: harness-leca. Reason: the pre-commit hook exports them and fixtures once rewrote the real repo (reference memory git-hook-env-leaks-into-tests). Checked: tests/git-isolation-guard.test.js.
- Sources: PI:14.

### R-17 Never write into the user's working repositories
- Rule: The Harness must not write files into the user's own repositories on its own. Any adapter that writes outside `projects/` and the harness repo is opt-in and marked as managed.
- Scope: harness-leca product. Reason: those repos belong to other teams; stray folders pollute their status. Checked: tools/lib/skill-mirror.js:87-93 (opt-in `mirrorToWorkspace`).
- Sources: M-p/never-write-into-user-repos:10-14.
