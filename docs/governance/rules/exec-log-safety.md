# Rules: executive log, safety, secrets and delegation (DRAFT, pending user approval)

Source keys: see [language.md](language.md).

### R-37 Record work in the executive log
- Rule: As work happens, record deliveries, decisions, findings, corrections (including the agent's own mistakes), approvals and open items with `node tools/exec-log.js add` (one or two sentences plus the evidence: file or commit). `npm run report` builds the report from git, stories, dossiers and this log. Procedure in `docs/executive/README.md`.
- Scope: harness-leca. Reason: decisions, corrections and approvals happen in conversation and leave no trace in commits (M-p/executive-log-habit:10). Checked: `node tools/exec-log.js verify` (missing evidence, duplicate ids); recording is manual.
- Sources: CL:26; PI:13; M-p/executive-log-habit:10; M-p/autonomy-with-executive-report:14.

### R-38 Exec-log entries are in Portuguese
- Rule: Entries are written in Portuguese because the report quotes them as they are.
- Scope: harness-leca. Reason: report quotes entries (CL:26). Checked: manual. Status: exception to R-01, see C2.
- Sources: CL:26; M-p/executive-log-habit:10.

### R-39 Closing items and verifying the log
- Rule: Close pending entries with `--resolves`; run `verify` before reporting; an open item that already has a `Pendente` bullet in a story needs no entry. Before merging, renumber exec-log ids against main.
- Scope: harness-leca. Reason: parallel branches reuse ids (reference memory merge-checks-index-and-exec-log-ids). Checked: exec-log `verify`.
- Sources: M-p/executive-log-habit:10.

### R-40 Destructive actions need explicit confirmation
- Rule: Never remove files or directories, drop tables or delete permanent data without asking explicit permission and getting the user's confirmation in the chat.
- Scope: all projects. Reason: not stated. Checked: manual (plus the platform permission prompts and the external git safety hook).
- Sources: GI:6; M-p/autonomy-with-executive-report:14.

### R-41 No secrets in files
- Rule: Never write secrets (passwords, tokens, keys) to any file.
- Scope: repo. Reason: not stated. Checked: scripts/pre-commit.js (secret scan on added lines, `findSecrets` in tools/lib/redact); tools/memory.js refuses secrets.
- Sources: AG:18.

### R-42 Full computer access granted
- Rule: The agent has full access to the computer to run commands and manipulate files needed by the project (a grant of permission, limited by R-40 and R-13).
- Scope: all projects. Reason: not stated. Checked: not applicable (permission statement).
- Sources: GI:5.

### R-43 No claude engine for extraction or consolidation
- Rule: Do not run the `claude` engine for extraction or consolidation without an explicit request; prefer scripts or the free OpenCode combos via `node tools/opencode-delegate.js`.
- Scope: harness-leca (also in the saude-dispensacao instructions). Reason: save quota. Checked: tools/lib/llm.js:20 restricts the delegate tool to free models; the rule itself is manual.
- Sources: PI:22; AG:49.

### R-44 Keep surgical work in session; verify delegated results
- Rule: Keep surgical edits (under 3 files or 200 lines) and anything needing already-loaded context in the current session. Verify every delegated result.
- Scope: harness-leca. Reason: not stated. Checked: manual. Note: "3 files" here is a different threshold from R-28.
- Sources: PI:23; M-p/delegate-to-subagents:10.

### R-45 Delegate bounded work to the cheapest capable executor
- Rule: Delegate independent, mechanical or wide work: matching 9Router `harness-*` combo or free OpenCode first; Claude Haiku for simple bounded checks, Sonnet for judgment-heavy work; keep Opus for coordination, planning, review and decisions. Read large files in samples, not whole.
- Scope: harness-leca (M-g/prefer-cheaper-models is global). Reason: save the main session's context and quota (M-p/delegate-to-subagents:12). Checked: manual.
- Sources: M-p/delegate-to-subagents:10-12; M-p/delivery-workflow-prototype-subagents:10; M-g/prefer-cheaper-models-for-delegable-work:10.

### R-46 Say what went to whom
- Rule: In the reply, say what was delegated to whom and relay the results, since the user does not see subagent reports.
- Scope: harness-leca. Reason: user visibility. Checked: manual.
- Sources: M-p/delegate-to-subagents:12.

### R-47 Rate-limited providers run sequentially
- Rule: Run delegated calls that hit the same rate-limited free providers one at a time.
- Scope: harness-leca. Reason: provider rate limits. Checked: manual.
- Sources: M-p/delegate-to-subagents:10.
