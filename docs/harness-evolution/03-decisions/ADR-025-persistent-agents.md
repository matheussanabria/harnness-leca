# ADR-025: Persistent agents with layered memory and per-action permissions

- Status: approved by the user on 2026-12-03. On 2026-12-04 the user moved the visual workflow editor into the MVP.
- Date: 2026-12-03
- Related: EP-33, ADR-022 (browser runtime), EP-08 (workflows), EP-13 (agent memory), EP-23 (engine host), EP-31

## Context
Agents today are DAI role files, identical in every project, with no identity, memory or state between chats. The user wants the full OpenBot-style architecture: autonomy, own memory, workflows, skills and browser, memory per project and across projects. A context pack (Agent Studio, Workflow Studio, Cognitive Runtime, shared infrastructure, 2026-11-30) is the functional input; its own ADR numbers are not used.

## Decision
1. **Two agent scopes.** A *global* agent works in any project. A *project* agent exists in one project only. Both use the DAI Agent contract (ADR-026).
2. **Source of truth is files** (DAI, `global/agents/<id>/` or `projects/<slug>/agents/<id>/`, resolved by `tools/lib/layers/`), projected onto the four engines by the existing adapters. Runtime state (sessions, queue, executions, approvals) lives in SQLite.
3. **Published versions are immutable.** Each execution records `agentId` and `agentVersion`.
4. **Memory layers:** agent craft (follows the agent across projects), agent in project, project, global. Every layer uses the EP-13 item contract and secret refusal.
5. **Promotion is manual.** A lesson moves from the agent-in-project layer to the craft layer only after the user approves that specific text. Project agents have no craft layer. Nothing else crosses projects.
6. **Permissions are per agent and per action.** Each action class resolves to `allow`, `ask` or `deny`. Autonomy levels L0 to L4 are presets over those classes. A project override may only restrict.
7. **Default level is L2:** reversible actions inside scope and budget run alone; sending, publishing, paying, deleting and reading secrets are never `allow` by default.
8. **Enforcement is in the Harness, not in the prompt.** An agent cannot change its own permissions, versions or policies. An engine that cannot enforce an `ask` or `deny` for an action class must not receive that tool, and the UI says so.
9. **The cognitive layer is optional and observational first.** It records experiences and proposes revisions; it authorizes no action. No claim of consciousness is made.
10. **OpenBot parity is functional only.** No code or assets are copied (PolyForm Noncommercial).

## Consequences
- EP-33 grows from a reduced scope to eight phases; the browser phase waits for EP-31.03, 31.04 and 31.07.
- Permission data is modelled from the first story so the management panel does not require a migration of agent files.
- Manual promotion costs user attention; automatic promotion is revisited only with evidence from the review queue.

## Open
- How each engine enforces each action class (spike in 33.09).
- Export path for the existing OpenBot agents (33.18).

## Alternatives considered
- Reduced "project agent" only (previous EP-33 verdict): replaced by the user's choice.
- Shared memory across projects without review: rejected, it can move client data between projects.
