---
domain: process
module: architecture
feature: architecture-docs
summary: Harness architecture docs - chat context per surface, hybrid project config, delivery pipeline, validation.
paths: [docs/architecture/*.md, docs/architecture/pt-BR/*.md, docs/PROJECT-BRIEF.md, docs/PROJECT-BRIEF.pt-BR.md, docs/harness-evolution/03-decisions/ADR-017-*.md, docs/provedores-llm-resumo-executivo.md]
keywords: [architecture, adr-017, pointer, chat, context, surface, project, config, repo, hybrid, delivery, pipeline, validation, gates, mind map, layers map, llm, providers, provedores, 9router]
updated: 2026-11-30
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
