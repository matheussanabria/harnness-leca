# ADR-027: Hybrid execution environments for agents

- Status: hybrid model approved by the user on 2026-12-04; details below await review.
- Date: 2026-12-04
- Related: ADR-022, ADR-025, ADR-026, EP-31, EP-32, EP-33

## Context
Agents must test features end to end across DES, TEST, HOM and PROD, issue invoices in web portals and export reports from the Dominio accounting desktop program (to be installed on another person's machine).

## Decision
1. Three execution profiles: **container** (default: code, commands, tests, web without certificates), **host browser** (dedicated agent profile, only when the network or a certificate requires it) and **Windows desktop** (one allowed program and one export folder; a VM or dedicated user is preferred).
2. No agent gets full access to the user's machine.
3. An **environment** (URL, credential reference, allowed actions) is a resource separate from the tool, the procedure and the permission. The effective permission also intersects the environment policy.
4. Irreversible external actions ask first and are never retried automatically (ADR-022).
5. Tier 3 files (client accounting data) are handled by path; their content and screen captures of them must not reach a model. Desktop automation with real data is blocked until a design enforces this.
6. File changes use one worktree or clone and one branch per agent, pull before start, pull request to merge; no push to main, no forced push. Git does not cover ignored files, secrets, databases or external effects.

## Open
- Where the Dominio runs (local install, remote desktop), licence in a VM, certificate access.
- How to automate it without screen content reaching a model.
- Sync of `projects/` (git-ignored) between machines.
- Container runtime and packaging (relates to EP-25.08).
