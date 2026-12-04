# ADR-026: DAI contracts define agents; the Harness authors, syncs and runs them

- Status: base approved by the user on 2026-12-03; amended on 2026-12-04 by the user's instructions (contract v3, sync, OpenBot migration). Amendment text awaits review.
- Date: 2026-12-04
- Related: ADR-025, EP-33, DAI metamodel 1.1.0 (`harness-dai`)

## Context
DAI has versioned contracts and validators for agents (v2), workflows (v1), skills, rules and policies, and exports to Claude Code. The Harness resolves skills, agents and workflows from the DAI, global and project layers. OpenBot agents do not follow any manifest.

## Decision
1. **Agent contract v3 in DAI** adds portable configuration to v2: model preference and fallbacks, reasoning effort, chat color, action permissions, budget, routines, notifications and browser needs. Maps and string lists only, as the DAI parser requires. v2 stays valid; migration is per agent.
2. **State stays in the Harness** (SQLite or local files): memory, lessons, sessions, executions, usage, secrets, webhook secrets and browser sessions. None of it is written into DAI.
3. **Authoring flows one way: Harness, then DAI, then Claude Code.** Publishing validates with the DAI validator, writes into a `harness-dai` branch and runs the DAI export. The user approves the commit. The Harness never writes into DAI without that explicit action.
4. **Project agents stay in the project layer** and are not synced to DAI.
5. **Every OpenBot agent becomes a DAI v3 agent.** The importer fills what OpenBot has; missing required fields keep the agent in `draft` until the user completes them. No text is invented as if it came from OpenBot.
6. **Permissions are the most restrictive** of the user ceiling, the manifest and the project. Layer override by id never widens them. `commit` and `deploy` always ask.
7. Persistent per-agent memory extends the DAI metamodel (subagents are stateless there); updated by the same `harness-dai` change as contract v3.
8. OpenBot is a design reference; no code or assets are copied.

## Consequences
- `harness-dai` changes first: template, `validate_agent.py`, `export_claude_code.py`, metamodel.
- The export must ignore v3 fields Claude Code cannot express; those are enforced only by the Harness.
- A workflow graph does not fit Workflow contract v1. Since the visual editor is in the MVP, ADR-028 is required before it.

## Alternatives considered
- Harness-owned `runtime.yaml` sidecar (previous text): replaced; the user wants one DAI contract.
- A new Harness-only agent format: rejected, duplicates DAI.
