---
domain: planning
module: epics
feature: epic-persistent-agents
summary: EP-33 persistent agents plan, ADR-025 and the agent screen prototype.
paths: [docs/harness-evolution/02-epics/EP-33-agentes-persistentes/*.md, docs/harness-evolution/03-decisions/ADR-025-*.md, docs/harness-evolution/03-decisions/ADR-026-*.md, docs/harness-evolution/03-decisions/ADR-027-*.md, docs/features/agentes-persistentes/**]
keywords: [ep-33, agents, persistent, memory, permissions, autonomy, openbot, adr-025]
updated: 2026-12-04
---

| File | Responsibility |
|---|---|
| `docs/harness-evolution/02-epics/EP-33-agentes-persistentes/README.md` | Epic plan: memory layers, autonomy levels, phases and stories. |
| `docs/harness-evolution/03-decisions/ADR-025-persistent-agents.md` | Decision on agent scopes, versions, memory promotion and per-action permissions. |
| `docs/features/agentes-persistentes/_status.md` | Delivery dossier of the planning stage. |
| `docs/features/agentes-persistentes/03-prototype.html` | Agent screen prototype with demo data: identity, memory, permissions, deliveries. |
| `docs/harness-evolution/03-decisions/ADR-026-dai-contracts-as-base.md` | Decision that DAI contracts define agents and the Harness runs them. |
| `docs/features/agentes-persistentes/discovery/DISCOVERY_REPORT.md` | Findings, reuse inventory, ADR list, risks and open questions. |
| `docs/features/agentes-persistentes/discovery/AS_IS_TO_BE_GAP_MATRIX.md` | Capability gap matrix linked to EP-33 stories. |
| `docs/features/agentes-persistentes/discovery/IMPLEMENTATION_ROADMAP.md` | Phase order and the recommended first vertical slice. |
| `docs/features/agentes-persistentes/discovery/INPUT_agent_ecosystem_architecture.md` | Architecture proposal supplied by the user, kept as input. |
| `docs/features/agentes-persistentes/prototype/style.css` | Prototype styles. |
| `docs/features/agentes-persistentes/prototype/data.js` | Prototype demo data: agents, actions, presets, node types. |
| `docs/features/agentes-persistentes/prototype/agent.js` | Prototype agent tabs. |
| `docs/features/agentes-persistentes/prototype/flow.js` | Prototype workflow editor and page events. |
| `docs/features/agentes-persistentes/prototype/engines.js` | Prototype snapshot of the engine catalog. |
| `docs/features/agentes-persistentes/prototype/extras.js` | Prototype models, appearance, relationships and memory locations. |
| `docs/features/agentes-persistentes/prototype/usage.js` | Prototype usage filters, charts and audit trail. |
| `docs/harness-evolution/03-decisions/ADR-027-agent-execution-environments.md` | Decision on container, host browser and desktop execution profiles. |
| `docs/features/agentes-persistentes/PLAN-nova-sessao.md` | Handoff plan: state, approvals, ordered steps and pending items. |
| `docs/harness-evolution/02-epics/EP-33-agentes-persistentes/33.01-contrato-agente-v3.md` | Story: agent contract v3 in DAI. |
| `docs/harness-evolution/02-epics/EP-33-agentes-persistentes/33.04-memoria-agente-no-projeto.md` | Story: per-agent memory inside a project. |
| `docs/harness-evolution/02-epics/EP-33-agentes-persistentes/33.05-oficio-e-fila-de-licoes.md` | Story: agent craft, lesson approval queue and Memory tab. |
| `docs/features/agentes-persistentes/02-bdd.feature` | BDD scenarios CP-01 to CP-16 for stories 33.01, 33.04 and 33.05. |
| `docs/harness-evolution/02-epics/EP-33-agentes-persistentes/33.19-indice-sqlite-e-memoria-essencial.md` | Story: SQLite search index over memory files and essential mark. |
| `docs/features/agentes-persistentes/04-prototype-memoria.html` | Prototype of memory search and the essential mark (33.19). |
