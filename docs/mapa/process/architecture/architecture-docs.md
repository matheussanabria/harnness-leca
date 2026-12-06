---
domain: process
module: architecture
feature: architecture-docs
summary: Harness architecture docs - chat context per surface, hybrid project config, delivery pipeline, validation.
paths: [docs/governance/*.md, docs/governance/rules/*.md, docs/architecture/*.md, docs/architecture/pt-BR/*.md, docs/PROJECT-BRIEF.md, docs/PROJECT-BRIEF.pt-BR.md, docs/harness-evolution/03-decisions/ADR-017-*.md, docs/provedores-llm-resumo-executivo.md]
keywords: [governance, rules catalogue, architecture, adr-017, pointer, chat, context, surface, project, config, repo, hybrid, delivery, pipeline, validation, gates, mind map, layers map, llm, providers, provedores, 9router]
updated: 2026-12-06
---

| File | Responsibility |
|---|---|
| `docs/provedores-llm-resumo-executivo.md` | Portuguese executive snapshot (2026-11-30) of LLM engines, 9Router combos, routing, usage and gaps, written to brief an external LLM. |
| `docs/architecture/PROJECT-STATUS.md` | Evidence-qualified architecture and planning brief; status discrepancies and proposed priorities. |
| `docs/architecture/PROJECT-STATUS.pt-BR.md` | Portuguese counterpart of the architecture and planning decision brief. |
| `docs/PROJECT-BRIEF.md` | Portable product and architecture brief for contributors and LLM reviewers, with current capabilities, boundaries and future white-paper scope. |
| `docs/PROJECT-BRIEF.pt-BR.md` | Portuguese version of the project brief, maintained together with the English version. |
| `docs/architecture/README.md` | Index of the architecture docs and the list of main gaps with their ids. |
| `docs/architecture/01-chat-context-by-surface.md` | What context the chat loads per surface, artifact recognition, chat persistence, gaps and the provider proposal. |
| `docs/architecture/02-project-config-hybrid.md` | Where each feature finds per-project config (harness vs repo), resolver duplication and the pointer-not-copy standard. |
| `docs/architecture/03-delivery-pipeline.md` | Ateliê and DS to deploy: stages, agents, skills, traceable deliverables, documentation and layers map assembly. |
| `docs/architecture/04-validation-and-gates.md` | Traceability gates, proposed feature mind map, prototype vs code gates G10-G13 and technical checks. |
| `docs/architecture/pt-BR/README.md` | Portuguese variant of the architecture index and gap list. |
| `docs/architecture/pt-BR/01-contexto-do-chat-por-superficie.md` | Portuguese variant of 01, chat context per surface. |
| `docs/architecture/pt-BR/02-configuracao-hibrida-do-projeto.md` | Portuguese variant of 02, hybrid project config. |
| `docs/architecture/pt-BR/03-pipeline-de-entrega.md` | Portuguese variant of 03, delivery pipeline. |
| `docs/architecture/pt-BR/04-validacao-e-gates.md` | Portuguese variant of 04, validation and gates. |
| `docs/harness-evolution/03-decisions/ADR-017-project-config-pointer-not-copy.md` | ADR-017: product artifacts live in the project repo, the harness keeps a pointer and one resolver. |
| `docs/governance/README.md` | Governance entry point: rules catalogue now; layers contract, rastreio and gate planned (EP-36.03 to 36.06). |
| `docs/governance/rules.md` | Draft catalogue of Harness rules (ids `R-nn`): index by theme, open items, what is not catalogued. |
| `docs/governance/rules/language.md` | Rules R-01 to R-05: language split, one language per doc, clickable links, standalone replies. |
| `docs/governance/rules/code-style.md` | Rules R-06 to R-09: file size, no God Files, single responsibility, FontAwesome icons without emojis. |
| `docs/governance/rules/map.md` | Rules R-10 to R-12: map updated in the same task, map structure and limits, locate through the map. |
| `docs/governance/rules/git.md` | Rules R-13 to R-17: separate worktree, merge when verified, commit approval, git env in tests, no writes into user repos. |
| `docs/governance/rules/memory.md` | Rules R-18 to R-26: memory as context, CLI-only saves, instructions untouched, data not commands, four engines, source of truth. |
| `docs/governance/rules/delivery.md` | Rules R-27 to R-36: declare the route, short route, BDD ids, done-check, scrum CLI only, prototype first, autonomy. |
| `docs/governance/rules/exec-log-safety.md` | Rules R-37 to R-47: executive log, destructive actions, secrets, delegation and cost. |
| `docs/governance/rules/stack-engines.md` | Rules R-48 to R-54: frontend and backend stack, test runner, coordination protocol, skills, engines without the hook. |
| `docs/governance/_extraction-2026-12-02.md` | Working extraction (Portuguese): where each rule appears, 12 contradictions with options, reduction proposal. |
