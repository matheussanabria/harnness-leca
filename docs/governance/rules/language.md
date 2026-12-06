# Rules: language and replies (DRAFT, pending user approval)

Source keys: CL = `CLAUDE.md`; GI = `global/instructions.md`; PI = `projects/harness-leca/instructions.md`; RC = `docs/delivery/rota-curta.md`; AG = root `AGENTS.md`; EC = `tools/lib/export/codex.js` (generated block); M-g/<n> = `global/memory/feedback/<n>.md`; M-p/<n> = `projects/harness-leca/memory/feedback/<n>.md`. GI, PI and the memory items are local data (git-ignored); their line numbers refer to the main checkout.

### R-01 Language split
- Rule: Agent-facing files (code, comments, technical docs, skills, memories, commit messages) are in English. Conversations with the user, plans, stories and backlog discussion are in Brazilian Portuguese.
- Scope: all projects (GI); the planning half is also stated as harness-leca only (M-p/planning-in-portuguese). Reason: English costs fewer tokens for agents; the user wants to plan in their own language (M-g/bilingual-documentation:12, M-p/planning-in-portuguese:10-14).
- Checked: manual. Status: OPEN, see contradiction C2 (CLAUDE.md, rota-curta.md, the exec-log and most of docs/ are Portuguese).
- Sources: GI:4; PI:15; M-g/bilingual-documentation:10-14; M-p/planning-in-portuguese:10-14.

### R-02 One language per document
- Rule: Never keep the same documentation in two languages.
- Scope: all projects. Reason: bilingual docs double maintenance and reading cost (M-g/bilingual-documentation:12). Checked: manual.
- Sources: GI:4; M-g/bilingual-documentation:10.

### R-03 Existing Portuguese files stay until translated on request
- Rule: Do not translate existing Portuguese files unless the user asks.
- Scope: all projects. Reason: not stated. Checked: manual.
- Sources: GI:4; M-g/bilingual-documentation:14.

### R-04 Clickable links for everything cited
- Rule: Every ADR, story, dossier, prototype, branch or file cited in a reply is a clickable Markdown link with the repo-relative path; never ask for acceptance of a document without its link in the same message; every status or pending list ends with direct links.
- Scope: harness-leca only (memory). Reason: the user could not see what was pending and complained it happened again (2026-11-23, 2026-11-28). Checked: manual.
- Sources: M-p/link-cited-documents:10-14; M-p/pending-items-need-direct-links:10-14; M-p/clear-navigable-replies:10.

### R-05 Replies stand alone
- Rule: Name each item by what it does on screen, with the id only as a suffix; state what is needed from the user; leave internal housekeeping out unless it needs a decision; check that each reference is understandable without the chat history.
- Scope: harness-leca only. Reason: the user works in several parallel chats and does not remember ids (M-p/clear-navigable-replies:10). Checked: manual.
- Sources: M-p/clear-navigable-replies:10.
